const SYMBOLS = {
  le: "≤",
  leq: "≤",
  ge: "≥",
  geq: "≥",
  ne: "≠",
  neq: "≠",
  land: "∧",
  wedge: "∧",
  lor: "∨",
  vee: "∨",
  neg: "¬",
  lnot: "¬",
  cdot: "⋅",
  times: "×",
  ast: "∗",
  pm: "±",
  mp: "∓",
  infin: "∞",
  infty: "∞",
  approx: "≈",
  sim: "∼",
  equiv: "≡",
  in: "∈",
  notin: "∉",
  subset: "⊂",
  subseteq: "⊆",
  forall: "∀",
  exists: "∃",
  to: "→",
  rightarrow: "→",
  leftarrow: "←",
  Rightarrow: "⇒",
  Leftrightarrow: "⇔",
  cdots: "⋯",
  ldots: "…",
  cap: "∩",
  cup: "∪",
  emptyset: "∅",
  partial: "∂",
  nabla: "∇",
  sum: "∑",
  prod: "∏",
  int: "∫",
  therefore: "∴",
  because: "∵",
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  theta: "θ",
  lambda: "λ",
  mu: "μ",
  pi: "π",
  sigma: "σ",
  tau: "τ",
  phi: "φ",
  omega: "ω",
  Omega: "Ω",
  Delta: "Δ",
  Sigma: "Σ",
  Pi: "Π",
};

const SUPER = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  "=": "⁼",
  n: "ⁿ",
  i: "ⁱ",
};

const SUB = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
  "+": "₊",
  "-": "₋",
  a: "ₐ",
  e: "ₑ",
  i: "ᵢ",
  o: "ₒ",
  n: "ₙ",
};

export function stripPdfPills(text) {
  return (text || "")
    .replace(/[ \t]*\bPDF(?:\s*\+\s*\d+)?\b/g, "")
    .replace(/[ \t]+\n/g, "\n");
}

export function hasLatex(text) {
  return /\$[^$]+\$|\\\(|\\\[|\\frac\b|\\le\b|\\leq\b|\\land\b|\\lor\b|\\neg\b|\\ge\b|\\cdot\b/.test(
    text || ""
  );
}

function mapChars(value, table) {
  return [...String(value)].map((ch) => table[ch] ?? ch).join("");
}

function replaceCommands(s) {
  return s
    .replace(/\\%/g, "%")
    .replace(/\\,/g, " ")
    .replace(/\\;/g, " ")
    .replace(/\\!/g, "")
    .replace(/\\ /g, " ")
    .replace(/\\text\{([^{}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^{}]*)\}/g, "$1")
    .replace(/\\mathbf\{([^{}]*)\}/g, "$1")
    .replace(/\\left\s*/g, "")
    .replace(/\\right\s*/g, "")
    .replace(/\\([a-zA-Z]+)/g, (m, cmd) => SYMBOLS[cmd] ?? m)
    .replace(/\\[{}]/g, "")
    .replace(/¬\s+(?=[A-Za-z(])/g, "¬");
}

export function latexToUnicode(src) {
  let s = String(src ?? "");
  const fracRe = /\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/;
  while (fracRe.test(s)) {
    s = s.replace(fracRe, (_, a, b) => `(${a})/(${b})`);
  }
  s = s.replace(/\^\{([^{}]+)\}/g, (_, x) => mapChars(x, SUPER));
  s = s.replace(/\^([A-Za-z0-9+-])/g, (_, x) => mapChars(x, SUPER));
  s = s.replace(/_\{([^{}]+)\}/g, (_, x) => mapChars(x, SUB));
  s = s.replace(/_([A-Za-z0-9+-])/g, (_, x) => mapChars(x, SUB));
  s = replaceCommands(s).replace(/[{}]/g, "");
  return s.replace(/[ \t]+/g, " ").trim();
}

function readGroup(s, i) {
  if (s[i] !== "{") {
    return { content: s[i] || "", next: Math.min(i + 1, s.length) };
  }
  let depth = 0;
  const start = i + 1;
  for (let j = i; j < s.length; j += 1) {
    if (s[j] === "{") depth += 1;
    else if (s[j] === "}") {
      depth -= 1;
      if (depth === 0) return { content: s.slice(start, j), next: j + 1 };
    }
  }
  return { content: s.slice(start), next: s.length };
}

export function parseLatexMath(src) {
  const s = String(src ?? "");
  const nodes = [];
  let buffer = "";

  const flush = () => {
    if (!buffer) return;
    const text = replaceCommands(buffer).replace(/[{}]/g, "");
    if (text) nodes.push({ kind: "run", text });
    buffer = "";
  };

  let i = 0;
  while (i < s.length) {
    if (s.startsWith("\\frac", i)) {
      flush();
      i += 5;
      while (s[i] === " ") i += 1;
      const num = readGroup(s, i);
      i = num.next;
      while (s[i] === " ") i += 1;
      const den = readGroup(s, i);
      i = den.next;
      nodes.push({
        kind: "frac",
        num: parseLatexMath(num.content),
        den: parseLatexMath(den.content),
      });
      continue;
    }
    buffer += s[i];
    i += 1;
  }
  flush();
  return nodes.length ? nodes : [{ kind: "run", text: latexToUnicode(s) }];
}

export function nodesToUnicode(nodes) {
  return (nodes || [])
    .map((n) => {
      if (n.kind === "run") return n.text;
      if (n.kind === "frac") {
        return `(${nodesToUnicode(n.num)})/(${nodesToUnicode(n.den)})`;
      }
      return "";
    })
    .join("");
}

export function nodesToHtml(nodes, escapeHtml) {
  return (nodes || [])
    .map((n) => {
      if (n.kind === "run") return escapeHtml(n.text);
      if (n.kind === "frac") {
        return `<span class="frac"><span class="num">${nodesToHtml(n.num, escapeHtml)}</span><span class="den">${nodesToHtml(n.den, escapeHtml)}</span></span>`;
      }
      return "";
    })
    .join("");
}

export function splitRichText(text) {
  const source = text || "";
  const parts = [];
  const re =
    /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g;
  let last = 0;
  let match;
  while ((match = re.exec(source))) {
    if (match.index > last) {
      parts.push({ type: "text", text: source.slice(last, match.index) });
    }
    const latex = match[1] ?? match[2] ?? match[3] ?? match[4];
    const display = Boolean(match[1] || match[4]);
    parts.push({
      type: "math",
      latex,
      display,
      unicode: nodesToUnicode(parseLatexMath(latex)) || latexToUnicode(latex),
    });
    last = match.index + match[0].length;
  }
  if (last < source.length) {
    parts.push({ type: "text", text: source.slice(last) });
  }
  return parts.length ? parts : [{ type: "text", text: source }];
}

export function isDisplayMathLine(line) {
  const t = (line || "").trim();
  if (!t) return false;
  if (/^\$\$[\s\S]+\$\$$/.test(t)) return true;
  if (/^\\\[[\s\S]+\\\]$/.test(t)) return true;
  if (/^\$[^$]+\$\s*$/.test(t) && /\\frac|P\s*\(|\\le|\\ge|\\neg/.test(t)) return true;
  if (/\\frac/.test(t)) {
    return !/[.?!]\s+[A-Z]/.test(t);
  }
  return false;
}

export function isProblemHeading(line) {
  const t = (line || "").trim();
  return /^problem\s+[A-Z0-9][A-Za-z0-9]*\b/i.test(t) && t.length <= 100;
}

export function isPartHeading(line) {
  const t = (line || "").trim();
  return /^\([a-z0-9]{1,3}\)\s+\S/.test(t) && t.length <= 110 && !t.endsWith(".");
}

export function isDefinitionLine(line) {
  const t = (line || "").trim();
  const match = t.match(/^([^:]{1,40}):\s+(\S.*)$/);
  if (!match) return false;
  const label = match[1].trim();
  if (/^(to|from|date|subject|cc|re|http|https)$/i.test(label)) return false;
  if (label.split(/\s+/).length > 8) return false;
  return { label, text: match[2].trim() };
}
