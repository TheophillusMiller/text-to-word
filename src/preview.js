import { parseInlines } from "./parse.js";
import { nodesToHtml, parseLatexMath } from "./math.js";

function escapeHtml(text) {
  return (text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function inlineHtml(text) {
  return parseInlines(text)
    .map((part) => {
      if (part.math) {
        const body = nodesToHtml(parseLatexMath(part.latex), escapeHtml) || escapeHtml(part.text);
        return `<span class="math">${body}</span>`;
      }
      const safe = escapeHtml(part.text);
      if (part.bold) return `<strong>${safe}</strong>`;
      if (part.italics) return `<em>${safe}</em>`;
      if (part.code) return `<code>${safe}</code>`;
      return safe;
    })
    .join("");
}

export function renderPreview({ blocks, options, type }) {
  const font = options.font || "Calibri";
  const size = Number(options.bodySize) || 11;
  const spacing = options.spacing || "1.15";
  const indent = options.indent;
  const title = (options.title || "").trim();
  const author = (options.author || "").trim();
  const date = (options.date || "").trim();
  const paper = options.paper || "a4";
  const skipTitle = blocks.some((b) => b.type === "title") && !title;
  const displayTitle = title || blocks.find((b) => b.type === "title")?.text || "";
  const metaLine = [author, date].filter(Boolean).join("  ·  ");
  const hasTitleBlock = blocks.some((b) => b.type === "title");

  const cssFont =
    font === "Times New Roman" || font === "Georgia" || font === "Cambria"
      ? `"${font}", "Times New Roman", "Source Serif 4", serif`
      : font === "Myanmar Text"
        ? `"Myanmar Text", Padauk, sans-serif`
        : `"${font}", "Inter", sans-serif`;

  const lineHeight =
    spacing === "2.0" ? 2 : spacing === "1.5" ? 1.5 : spacing === "1.0" ? 1.15 : 1.28;

  if (!blocks.length) {
    return {
      html: `<div class="page-body"><p class="empty-preview">Your formatted page will appear here.</p></div>`,
      style: {
        fontFamily: cssFont,
        fontSize: `${size}pt`,
        lineHeight: String(lineHeight),
        paper,
      },
    };
  }

  let html = "";
  let firstPara = true;

  if (type?.id === "letter") {
    if (date) html += `<p class="meta right">${escapeHtml(date)}</p>`;
    if (author) html += `<p class="meta">${escapeHtml(author)}</p>`;
  } else if (type?.id === "memo") {
    html += `<p class="doc-kicker">Memorandum</p>`;
  } else if (title && !skipTitle) {
    html += `<h1 class="${type?.id === "academic" ? "center" : ""}">${escapeHtml(title)}</h1>`;
    if (metaLine) html += `<p class="meta ${type?.id === "academic" ? "center" : ""} rule">${escapeHtml(metaLine)}</p>`;
  } else if (metaLine && type?.id !== "letter" && !hasTitleBlock) {
    html += `<p class="meta">${escapeHtml(metaLine)}</p>`;
  }

  for (const block of blocks) {
    if (block.type === "title") {
      if (title) continue;
      html += `<h1 class="${type?.id === "academic" ? "center" : ""}">${escapeHtml(block.text)}</h1>`;
      if (metaLine) {
        html += `<p class="meta ${type?.id === "academic" ? "center" : ""} rule">${escapeHtml(metaLine)}</p>`;
      }
      continue;
    }
    if (block.type === "heading") {
      const tag = block.level >= 3 ? "h3" : "h2";
      html += `<${tag} class="h${block.level}">${inlineHtml(block.text)}</${tag}>`;
      firstPara = true;
      continue;
    }
    if (block.type === "definition") {
      html += `<p class="definition"><strong>${escapeHtml(block.label)}:</strong> ${inlineHtml(block.text)}</p>`;
      continue;
    }
    if (block.type === "equation") {
      html += `<p class="equation"><span class="math">${nodesToHtml(parseLatexMath(block.latex || block.text), escapeHtml) || escapeHtml(block.text)}</span></p>`;
      continue;
    }
    if (block.type === "memo") {
      html += `<p class="memo"><strong>${escapeHtml(block.label)}:</strong> ${escapeHtml(block.text)}</p>`;
      continue;
    }
    if (block.type === "salutation") {
      html += `<p class="salutation">${inlineHtml(block.text)}</p>`;
      firstPara = true;
      continue;
    }
    if (block.type === "closing") {
      html += `<p class="closing">${inlineHtml(block.text)}</p>`;
      if (author) html += `<p class="signature">${escapeHtml(author)}</p>`;
      continue;
    }
    if (block.type === "bullets") {
      html += `<ul>${block.items.map((item) => `<li>${inlineHtml(item)}</li>`).join("")}</ul>`;
      continue;
    }
    if (block.type === "numbered") {
      html += `<ol>${block.items.map((item) => `<li>${inlineHtml(item)}</li>`).join("")}</ol>`;
      continue;
    }
    if (block.type === "paragraph") {
      const cls =
        indent && type?.id !== "letter" && type?.id !== "memo" && !firstPara
          ? "indent"
          : "";
      html += `<p class="${cls}">${inlineHtml(block.text)}</p>`;
      firstPara = false;
    }
  }

  if (!html) {
    html = `<p class="empty-preview">Your formatted page will appear here.</p>`;
  }

  const header =
    options.header !== false && (displayTitle || type?.label)
      ? `<div class="page-header"><span>${escapeHtml(displayTitle || type.label)}</span>${date ? `<span>${escapeHtml(date)}</span>` : ""}</div>`
      : "";
  const footer =
    options.pageNumbers !== false
      ? `<div class="page-footer">Page 1</div>`
      : "";

  return {
    html: `${header}<div class="page-body">${html}</div>${footer}`,
    style: {
      fontFamily: cssFont,
      fontSize: `${size}pt`,
      lineHeight: String(lineHeight),
      paper,
    },
  };
}
