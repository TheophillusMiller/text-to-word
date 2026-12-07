# Text to Word

Paste plain text and download a professionally formatted `.docx` file. LaTeX-style math, headings, lists, and document structure are detected automatically — with a live Word preview before you export.

Everything runs in your browser. No uploads, no account, no server.
**[Live Demo](https://text-to-word-iota.vercel.app)**

![Text to Word Preview](./preview.png)
## Features

- **One-click export** — Paste text, tweak formatting, download a Word document.
- **Live preview** — See how the document will look on A4 or US Letter paper before exporting.
- **Smart document detection** — Automatically recognizes letters, memos, academic papers, reports, and articles, and applies sensible defaults for each.
- **LaTeX math** — Inline (`$g \le 10$`) and display (`$$...$$`) math is converted to native Word equations and Unicode symbols.
- **Rich text parsing** — Headings, bullet lists, numbered lists, bold/italic/code, and definition-style lines (`Junior: ...`).
- **Myanmar script** — Detects Myanmar Unicode text and switches to Myanmar Text font automatically.
- **Customizable output** — Title, author, date, font, size, line spacing, paper size, indentation, justification, headers, and page numbers.

## Quick start

**Requirements:** [Node.js](https://nodejs.org/) 18 or later

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev
```

Open the URL shown in the terminal (usually `http://localhost:5173`), paste your text, and click **Download Word**.

### Production build

```bash
npm run build
npm run preview
```

The built files are output to `dist/` and can be hosted on any static file server.

## Usage

1. Paste or type your text in the editor panel.
2. Review the live preview on the right.
3. Adjust formatting options if needed (title, font, spacing, etc.).
4. Click **Download Word** to save the `.docx` file.

Use **Load sample** to try the app with example academic text that includes math and lists.

## Supported text syntax

### Headings

```text
Problem B: Age brackets
# Markdown-style heading
## Subheading
ALL CAPS SHORT LINE
```

The first short line without ending punctuation may be treated as the document title.

### Math

| Style | Example | Result |
|-------|---------|--------|
| Inline | `$g \le 10 \land a < 16$` | Inline equation in the paragraph |
| Display | `$$P(D\|+) = \frac{...}{...}$$` | Centered block equation |

Common LaTeX commands are supported: `\frac`, `\le`, `\ge`, `\land`, `\lor`, `\neg`, Greek letters, and more.

### Lists

```text
- Bullet item one
- Bullet item two

1. Numbered item one
2. Numbered item two
```

### Inline formatting

```text
**bold text**
*italic text*
`inline code`
```

### Letters and memos

```text
Dear Dr. Smith,

Sincerely,

To: Engineering Team
From: Alex Chen
Subject: Q3 roadmap
```

Salutations, closings, and memo fields (`To:`, `From:`, `Subject:`, etc.) are detected and laid out accordingly.

## Document types

The app detects your content and picks appropriate formatting:

| Type | Detected when |
|------|----------------|
| **Letter** | Greeting or sign-off present |
| **Memo** | `To:` / `From:` / `Subject:` fields |
| **Academic** | LaTeX math, problem headings, citations, or abstract |
| **Report** | Section headings or report keywords (e.g. "Executive Summary") |
| **Article** | Multiple paragraphs of general prose |
| **Document** | Default fallback |

Formatting defaults (font, size, spacing) update automatically when the detected type changes.

## Project structure

```text
Text to Word/
├── index.html          # App shell
├── src/
│   ├── main.js         # UI and app logic
│   ├── parse.js        # Text → structured blocks
│   ├── detect.js       # Document type detection
│   ├── math.js         # LaTeX parsing and Unicode conversion
│   ├── buildDoc.js     # .docx generation (docx library)
│   ├── preview.js      # Live HTML preview
│   └── style.css       # App styling
├── vite.config.js
└── package.json
```

## Tech stack

- [Vite](https://vitejs.dev/) — Dev server and build tool
- [docx](https://www.npmjs.com/package/docx) — Word document generation
- Vanilla JavaScript — No framework dependencies

## License

Private project.
