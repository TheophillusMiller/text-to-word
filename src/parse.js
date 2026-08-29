import {
  hasLatex,
  isDefinitionLine,
  isDisplayMathLine,
  isPartHeading,
  isProblemHeading,
  latexToUnicode,
  splitRichText,
  stripPdfPills,
} from "./math.js";

const BULLET_RE = /^\s*(?:[-*•–]|\u2022)\s+(.+)$/;
const NUMBER_RE = /^\s*(\d+)[.)]\s+(.+)$/;
const MD_HEADING_RE = /^(#{1,3})\s+(.+)$/;
const CLOSING_RE =
  /^(sincerely|yours sincerely|yours faithfully|best regards|kind regards|warm regards|respectfully yours|respectfully|thanks|thank you|cheers|best|regards),?\s*$/i;
const MEMO_RE = /^(to|from|date|subject|cc|re)\s*:\s*(.+)$/i;
const HAS_MYANMAR = /[\u1000-\u109F\uAA60-\uAA7F]/;

function isSalutation(line) {
  const t = (line || "").trim();
  if (!t || /[.?!]$/.test(t)) return false;
  if (/^dear\s+\S+/i.test(t)) return true;
  if (/^to whom it may concern:?$/i.test(t)) return true;
  if (/^(hi|hello)\s+[A-Z][\w.'-]+(?:\s+[A-Z][\w.'-]+)?,?$/.test(t) && t.length < 42) {
    return true;
  }
  return false;
}

export function hasMyanmar(text) {
  return HAS_MYANMAR.test(text || "");
}

export function parseInlines(text) {
  const parts = [];
  for (const seg of splitRichText(text)) {
    if (seg.type === "math") {
      parts.push({
        math: true,
        latex: seg.latex,
        display: seg.display,
        text: seg.unicode,
      });
      continue;
    }
    const source = seg.text.includes("\\") ? latexToUnicode(seg.text) : seg.text;
    const re = /(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|`[^`]+`)/g;
    let last = 0;
    let match;
    while ((match = re.exec(source))) {
      if (match.index > last) {
        parts.push({ text: source.slice(last, match.index) });
      }
      const token = match[0];
      if (token.startsWith("**")) {
        parts.push({ text: token.slice(2, -2), bold: true });
      } else if (token.startsWith("`")) {
        parts.push({ text: token.slice(1, -1), code: true });
      } else {
        parts.push({ text: token.slice(1, -1), italics: true });
      }
      last = match.index + token.length;
    }
    if (last < source.length) {
      parts.push({ text: source.slice(last) });
    }
  }
  return parts.length ? parts : [{ text: text || "" }];
}

function headingLevelFromLine(line, nextLine, hasTitleAlready) {
  const trimmed = line.trim();
  const md = trimmed.match(MD_HEADING_RE);
  if (md) return { level: md[1].length, text: md[2].trim() };

  if (isProblemHeading(trimmed)) {
    return { level: 1, text: trimmed };
  }
  if (isPartHeading(trimmed)) {
    return { level: hasTitleAlready ? 2 : 1, text: trimmed };
  }

  if (trimmed.length < 2 || trimmed.length > 72 || /[.?!]$/.test(trimmed)) {
    return null;
  }

  const letters = trimmed.replace(/[^A-Za-z\u1000-\u109F]/g, "");
  const next = (nextLine || "").trim();
  const nextIsList = BULLET_RE.test(next) || NUMBER_RE.test(next);
  const nextIsLongerBody = next.length > trimmed.length + 18;
  const allCaps =
    letters.length >= 3 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-Z]/.test(trimmed);
  const shortLabel =
    trimmed.split(/\s+/).length <= 8 &&
    /^[\p{Lu}\p{N}\u1000-\u109F]/u.test(trimmed);

  if (allCaps || (shortLabel && (nextIsList || nextIsLongerBody))) {
    const text = allCaps ? toTitleCase(trimmed) : trimmed;
    const level = hasTitleAlready ? 2 : 1;
    return { level, text };
  }

  return null;
}

function toTitleCase(text) {
  return text
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

export function parseText(raw) {
  const text = stripPdfPills((raw || "").replace(/\r\n/g, "\n").replace(/\u00a0/g, " "));
  const lines = text.split("\n");
  const blocks = [];
  let i = 0;
  let usedFirstAsTitle = false;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    const memo = trimmed.match(MEMO_RE);
    if (memo) {
      blocks.push({
        type: "memo",
        label: memo[1].toUpperCase(),
        text: memo[2].trim(),
      });
      i += 1;
      continue;
    }

    if (isSalutation(trimmed)) {
      blocks.push({ type: "salutation", text: trimmed });
      i += 1;
      continue;
    }

    if (CLOSING_RE.test(trimmed)) {
      blocks.push({ type: "closing", text: trimmed.replace(/,?$/, ",") });
      i += 1;
      continue;
    }

    const nextNonEmpty = lines.slice(i + 1).find((l) => l.trim()) || "";
    const heading = headingLevelFromLine(
      trimmed,
      nextNonEmpty,
      blocks.some((b) => b.type === "title" || b.type === "heading")
    );
    if (heading) {
      if (!blocks.length) {
        blocks.push({ type: "title", text: heading.text });
      } else {
        blocks.push({ type: "heading", level: heading.level, text: heading.text });
      }
      i += 1;
      continue;
    }

    if (isDisplayMathLine(trimmed)) {
      const latex = trimmed
        .replace(/^\$\$/, "")
        .replace(/\$\$$/, "")
        .replace(/^\\\[/, "")
        .replace(/\\\]$/, "")
        .replace(/^\$/, "")
        .replace(/\$$/, "");
      blocks.push({ type: "equation", latex, text: latexToUnicode(latex) });
      i += 1;
      continue;
    }

    const definition = isDefinitionLine(trimmed);
    if (definition) {
      blocks.push({ type: "definition", label: definition.label, text: definition.text });
      i += 1;
      continue;
    }

    const numbered = trimmed.match(NUMBER_RE);
    if (numbered) {
      const items = [];
      while (i < lines.length) {
        const n = lines[i].trim().match(NUMBER_RE);
        if (n) {
          items.push(n[2]);
          i += 1;
          continue;
        }
        if (!lines[i].trim()) {
          i += 1;
          if (i < lines.length && NUMBER_RE.test(lines[i].trim())) continue;
          break;
        }
        break;
      }
      blocks.push({ type: "numbered", items });
      continue;
    }

    const bullet = trimmed.match(BULLET_RE);
    if (bullet) {
      const items = [];
      while (i < lines.length) {
        const b = lines[i].trim().match(BULLET_RE);
        if (b) {
          items.push(b[1]);
          i += 1;
          continue;
        }
        if (!lines[i].trim()) {
          i += 1;
          if (i < lines.length && BULLET_RE.test(lines[i].trim())) continue;
          break;
        }
        break;
      }
      blocks.push({ type: "bullets", items });
      continue;
    }

    const paraLines = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i];
      const nextTrim = next.trim();
      if (!nextTrim) break;
      if (
        headingLevelFromLine(
          nextTrim,
          lines.slice(i + 1).find((l) => l.trim()) || "",
          true
        ) ||
        isDisplayMathLine(nextTrim) ||
        isDefinitionLine(nextTrim) ||
        isProblemHeading(nextTrim) ||
        isPartHeading(nextTrim) ||
        BULLET_RE.test(nextTrim) ||
        NUMBER_RE.test(nextTrim) ||
        isSalutation(nextTrim) ||
        CLOSING_RE.test(nextTrim) ||
        MEMO_RE.test(nextTrim)
      ) {
        break;
      }
      paraLines.push(nextTrim);
      i += 1;
    }

    const joined = paraLines.join(" ");

    if (
      !usedFirstAsTitle &&
      blocks.length === 0 &&
      paraLines.length === 1 &&
      joined.length <= 90 &&
      !joined.endsWith(".") &&
      !joined.endsWith("?") &&
      !joined.endsWith("!")
    ) {
      usedFirstAsTitle = true;
      blocks.push({ type: "title", text: joined });
      continue;
    }

    blocks.push({ type: "paragraph", text: joined });
  }

  return blocks;
}

export function suggestedTitle(blocks, fallback = "Document") {
  const title = blocks.find((b) => b.type === "title" || (b.type === "heading" && b.level === 1));
  if (title?.text) return title.text;
  const firstPara = blocks.find((b) => b.type === "paragraph");
  if (firstPara?.text) {
    const sentence = firstPara.text.split(/(?<=[.?!])\s+/)[0];
    return sentence.length > 70 ? `${sentence.slice(0, 67).trim()}…` : sentence;
  }
  return fallback;
}

export { hasLatex };

export function suggestedFilename(title) {
  const slug = (title || "document")
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9\u1000-\u109F]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "document"}.docx`;
}
