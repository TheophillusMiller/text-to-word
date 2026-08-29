import "./style.css";
import { parseText, suggestedFilename, suggestedTitle, hasMyanmar } from "./parse.js";
import { detectDocumentType, defaultOptionsForType } from "./detect.js";
import { renderPreview } from "./preview.js";
import { downloadDocx } from "./buildDoc.js";

const SAMPLE = `Problem B: Age brackets

Let $g$ be high-school grade, $a$ be age in whole years, and $U$ mean enrollment in 1st-year university or higher.

(a) Precise Conditions
Junior: $g \\le 10 \\land a < 16 \\land \\neg U$ (10th grade or below AND under 16)
Youth: $(11 \\le g \\le 13) \\lor a \\ge 16$ (11th to 13th grade OR 16 and older)
Senior: $U \\lor a \\ge 19$ (1st-year university or higher OR 19 and older)

(b) Overlapping Conditions and Proposed Solution
A 19-year-old 12th grader qualifies as both Youth and Senior. Use this priority order:
1. If $U$ is true or $a \\ge 19$, assign Senior
2. If not Senior, and $(11 \\le g \\le 13)$ or $a \\ge 16$, assign Youth
3. All remaining students are Junior

Problem C: The healthcare machine

Find $P(D|+)$ using Bayes' Theorem.

- $P(D) = 1/500 = 0.002$
- $P(\\neg D) = 499/500 = 0.998$
- True positive rate: $P(+|D) = 98\\% = 0.98$
- False positive rate: $P(+|\\neg D) = 4\\% = 0.04$

(a) General Population Screening

$$P(D|+) = \\frac{P(+|D) \\cdot P(D)}{P(+|D) \\cdot P(D) + P(+|\\neg D) \\cdot P(\\neg D)}$$

$$P(D|+) = \\frac{0.98 \\cdot 0.002}{(0.98 \\cdot 0.002) + (0.04 \\cdot 0.998)}$$
`;

const app = document.querySelector("#app");

app.innerHTML = `
  <header class="top">
    <div class="brand">
      <span class="mark" aria-hidden="true"></span>
      <div>
        <h1>Text to Word</h1>
        <p>Paste a paragraph. Download a formatted .docx. LaTeX math is converted.</p>
      </div>
    </div>
    <div class="top-actions">
      <button type="button" class="ghost" id="sample-btn">Load sample</button>
      <button type="button" class="primary" id="download-btn">Download Word</button>
    </div>
  </header>

  <main class="layout">
    <section class="panel editor-panel">
      <label class="field-label" for="source">Your text</label>
      <textarea id="source" placeholder="Paste or type here. $g \\le 10$ and \\frac{a}{b} become real math in Word."></textarea>
      <div class="status-row">
        <span id="detect-pill" class="pill">Document</span>
        <span id="detect-reason" class="muted">Paste text to format.</span>
        <span id="counts" class="muted counts"></span>
      </div>

      <details class="options" open>
        <summary>Formatting</summary>
        <div class="grid">
          <label>Title
            <input id="opt-title" type="text" placeholder="Optional — auto from first line" />
          </label>
          <label>Author
            <input id="opt-author" type="text" placeholder="Optional" />
          </label>
          <label>Date
            <input id="opt-date" type="text" />
          </label>
          <label>File name
            <input id="opt-filename" type="text" placeholder="document.docx" />
          </label>
          <label>Font
            <select id="opt-font">
              <option>Calibri</option>
              <option>Times New Roman</option>
              <option>Georgia</option>
              <option>Arial</option>
              <option>Cambria</option>
              <option>Myanmar Text</option>
            </select>
          </label>
          <label>Size
            <select id="opt-size">
              <option>11</option>
              <option>12</option>
              <option>13</option>
              <option>14</option>
            </select>
          </label>
          <label>Line spacing
            <select id="opt-spacing">
              <option value="1.0">Single</option>
              <option value="1.15" selected>1.15</option>
              <option value="1.5">1.5</option>
              <option value="2.0">Double</option>
            </select>
          </label>
          <label>Paper
            <select id="opt-paper">
              <option value="a4">A4</option>
              <option value="letter">US Letter</option>
            </select>
          </label>
        </div>
        <div class="checks">
          <label class="check"><input id="opt-indent" type="checkbox" /> First-line indent</label>
          <label class="check"><input id="opt-justify" type="checkbox" /> Justify text</label>
          <label class="check"><input id="opt-header" type="checkbox" checked /> Header</label>
          <label class="check"><input id="opt-pages" type="checkbox" checked /> Page numbers</label>
        </div>
      </details>
    </section>

    <section class="panel preview-panel">
      <div class="preview-bar">
        <span class="field-label">Word preview</span>
        <span id="type-note" class="muted"></span>
      </div>
      <div class="paper-stage">
        <article id="paper" class="paper a4" aria-live="polite"></article>
      </div>
    </section>
  </main>
`;

const source = document.querySelector("#source");
const paper = document.querySelector("#paper");
const detectPill = document.querySelector("#detect-pill");
const detectReason = document.querySelector("#detect-reason");
const counts = document.querySelector("#counts");
const typeNote = document.querySelector("#type-note");
const downloadBtn = document.querySelector("#download-btn");
const sampleBtn = document.querySelector("#sample-btn");

const fields = {
  title: document.querySelector("#opt-title"),
  author: document.querySelector("#opt-author"),
  date: document.querySelector("#opt-date"),
  filename: document.querySelector("#opt-filename"),
  font: document.querySelector("#opt-font"),
  size: document.querySelector("#opt-size"),
  spacing: document.querySelector("#opt-spacing"),
  paper: document.querySelector("#opt-paper"),
  indent: document.querySelector("#opt-indent"),
  justify: document.querySelector("#opt-justify"),
  header: document.querySelector("#opt-header"),
  pages: document.querySelector("#opt-pages"),
};

fields.date.value = new Intl.DateTimeFormat(undefined, {
  dateStyle: "long",
}).format(new Date());

let lastTypeId = "";
let autoTitle = true;
let autoFile = true;
let autoFormat = true;

fields.title.addEventListener("input", () => {
  autoTitle = fields.title.value.trim() === "";
});
fields.filename.addEventListener("input", () => {
  autoFile = fields.filename.value.trim() === "";
});
["font", "size", "spacing", "indent"].forEach((key) => {
  fields[key].addEventListener("change", () => {
    autoFormat = false;
  });
});

function readOptions() {
  return {
    title: fields.title.value,
    author: fields.author.value,
    date: fields.date.value,
    filename: fields.filename.value.trim() || "document.docx",
    font: fields.font.value,
    bodySize: Number(fields.size.value),
    spacing: fields.spacing.value,
    paper: fields.paper.value,
    indent: fields.indent.checked,
    align: fields.justify.checked ? "justify" : "left",
    header: fields.header.checked,
    pageNumbers: fields.pages.checked,
  };
}

function wordCount(text) {
  const words = (text.trim().match(/\S+/g) || []).length;
  const chars = text.length;
  return `${words} word${words === 1 ? "" : "s"} · ${chars} characters`;
}

function refresh() {
  const text = source.value;
  const blocks = parseText(text);
  const type = detectDocumentType(text, blocks);
  const myanmar = hasMyanmar(text);

  if (autoFormat && type.id !== lastTypeId) {
    const defaults = defaultOptionsForType(type.id, myanmar);
    fields.font.value = defaults.font;
    fields.size.value = String(defaults.bodySize);
    fields.spacing.value = defaults.spacing;
    fields.indent.checked = defaults.indent;
    lastTypeId = type.id;
  } else if (myanmar && autoFormat && fields.font.value !== "Myanmar Text") {
    fields.font.value = "Myanmar Text";
    fields.size.value = "13";
  }

  if (autoTitle && !fields.title.matches(":focus")) {
    const suggestion = suggestedTitle(blocks, "");
    const firstIsTitle = blocks[0]?.type === "title";
    if (type.id === "letter" || type.id === "memo") {
      fields.title.value = firstIsTitle ? suggestion : "";
    } else {
      fields.title.value = firstIsTitle ? "" : suggestion;
    }
  }

  if (autoFile && !fields.filename.matches(":focus")) {
    const nameSource =
      type.id === "letter"
        ? fields.author.value.trim() || "letter"
        : fields.title.value || suggestedTitle(blocks);
    fields.filename.value = suggestedFilename(nameSource);
  }

  detectPill.textContent = type.label;
  detectReason.textContent = text.trim() ? type.reason : "Paste text to format.";
  counts.textContent = text.trim() ? wordCount(text) : "";
  typeNote.textContent = text.trim() ? `Detected as ${type.label}` : "";

  const options = readOptions();
  const preview = renderPreview({ blocks, options, type });
  paper.className = `paper ${preview.style.paper}`;
  paper.style.fontFamily = preview.style.fontFamily;
  paper.style.fontSize = preview.style.fontSize;
  paper.style.lineHeight = preview.style.lineHeight;
  paper.innerHTML = preview.html;
}

source.addEventListener("input", refresh);
Object.values(fields).forEach((el) => {
  el.addEventListener("input", refresh);
  el.addEventListener("change", refresh);
});

sampleBtn.addEventListener("click", () => {
  source.value = SAMPLE;
  autoTitle = true;
  autoFile = true;
  autoFormat = true;
  lastTypeId = "";
  refresh();
  source.focus();
});

downloadBtn.addEventListener("click", async () => {
  const text = source.value.trim();
  if (!text) {
    source.focus();
    source.classList.add("shake");
    setTimeout(() => source.classList.remove("shake"), 400);
    return;
  }

  downloadBtn.disabled = true;
  downloadBtn.textContent = "Preparing…";
  try {
    const blocks = parseText(source.value);
    const type = detectDocumentType(source.value, blocks);
    await downloadDocx({ blocks, options: readOptions(), type });
  } catch (error) {
    console.error(error);
    downloadBtn.textContent = "Could not create file";
    setTimeout(() => {
      downloadBtn.textContent = "Download Word";
    }, 1800);
    downloadBtn.disabled = false;
    return;
  }
  downloadBtn.disabled = false;
  downloadBtn.textContent = "Download Word";
});

refresh();
