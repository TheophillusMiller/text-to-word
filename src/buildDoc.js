import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  LineRuleType,
  Math as DocxMath,
  MathFraction,
  MathRun,
  Packer,
  PageNumber,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import { parseInlines } from "./parse.js";
import { latexToUnicode, parseLatexMath } from "./math.js";

const PAGE = {
  a4: { width: 11906, height: 16838 },
  letter: { width: 12240, height: 15840 },
};

const LINE = {
  "1.0": 240,
  "1.15": 276,
  "1.5": 360,
  "2.0": 480,
};

function halfPoints(pt) {
  return Math.round(pt * 2);
}

function toDocxMathChildren(nodes) {
  const out = [];
  for (const node of nodes || []) {
    if (node.kind === "run" && node.text) {
      out.push(new MathRun(node.text));
    } else if (node.kind === "frac") {
      const numerator = toDocxMathChildren(node.num);
      const denominator = toDocxMathChildren(node.den);
      out.push(
        new MathFraction({
          numerator: numerator.length ? numerator : [new MathRun(" ")],
          denominator: denominator.length ? denominator : [new MathRun(" ")],
        })
      );
    }
  }
  return out;
}

function mathFromLatex(latex) {
  const children = toDocxMathChildren(parseLatexMath(latex));
  return new DocxMath({
    children: children.length
      ? children
      : [new MathRun(latexToUnicode(latex) || " ")],
  });
}

function childrenFromText(text, extras = {}) {
  const nodes = [];
  for (const part of parseInlines(text)) {
    if (part.math) {
      nodes.push(mathFromLatex(part.latex));
      continue;
    }
    if (!part.text) continue;
    nodes.push(
      new TextRun({
        text: part.text,
        bold: part.bold || extras.bold,
        italics: part.italics || extras.italics,
        font: part.code ? "Consolas" : extras.font,
        size: extras.size,
        color: extras.color,
      })
    );
  }
  return nodes.length
    ? nodes
    : [new TextRun({ text: " ", font: extras.font, size: extras.size })];
}

function headingLevel(level) {
  if (level <= 1) return HeadingLevel.HEADING_1;
  if (level === 2) return HeadingLevel.HEADING_2;
  return HeadingLevel.HEADING_3;
}

export async function downloadDocx({ blocks, options, type }) {
  const doc = buildDocument({ blocks, options, type });
  const blob = await Packer.toBlob(doc);
  const name = options.filename || "document.docx";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name.endsWith(".docx") ? name : `${name}.docx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function buildDocument({ blocks, options, type }) {
  const font = options.font || "Calibri";
  const bodySize = halfPoints(Number(options.bodySize) || 11);
  const titleSize = halfPoints(Math.max(16, (Number(options.bodySize) || 11) + 7));
  const line = LINE[options.spacing] || LINE["1.15"];
  const page = PAGE[options.paper] || PAGE.a4;
  const indent = options.indent ? 720 : 0;
  const after = options.spacing === "2.0" ? 0 : 200;
  const align =
    options.align === "justify"
      ? AlignmentType.JUSTIFIED
      : AlignmentType.LEFT;
  const accent = "1E3A5F";
  const title = (options.title || "").trim();
  const author = (options.author || "").trim();
  const date = (options.date || "").trim();
  const includeHeader = options.header !== false;
  const includePageNumbers = options.pageNumbers !== false;
  const skipBuiltinTitle = blocks.some((b) => b.type === "title") && !title;
  const displayTitle = title || blocks.find((b) => b.type === "title")?.text || "";
  const metaLine = [author, date].filter(Boolean).join("  ·  ");

  const children = [];

  if (type?.id === "letter") {
    if (date) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { after: 240, line, lineRule: LineRuleType.AUTO },
          children: [new TextRun({ text: date, font, size: bodySize })],
        })
      );
    }
    if (author) {
      children.push(
        new Paragraph({
          spacing: { after: 400, line, lineRule: LineRuleType.AUTO },
          children: [new TextRun({ text: author, font, size: bodySize })],
        })
      );
    }
  } else if (type?.id === "memo") {
    children.push(
      new Paragraph({
        spacing: { after: 280 },
        children: [
          new TextRun({
            text: "MEMORANDUM",
            bold: true,
            font,
            size: halfPoints(16),
            color: accent,
          }),
        ],
      })
    );
  } else if (title && !skipBuiltinTitle) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.TITLE,
        alignment:
          type?.id === "academic" ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: author || date ? 80 : 280 },
        children: [
          new TextRun({
            text: title,
            bold: true,
            font,
            size: titleSize,
            color: accent,
          }),
        ],
      })
    );
    const meta = [author, date].filter(Boolean).join("  ·  ");
    if (meta) {
      children.push(
        new Paragraph({
          alignment:
            type?.id === "academic" ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { after: 360 },
          border: {
            bottom: {
              color: "D9DEE7",
              space: 8,
              style: BorderStyle.SINGLE,
              size: 6,
            },
          },
          children: [
            new TextRun({
              text: meta,
              font,
              size: halfPoints(10),
              color: "5B6573",
              italics: true,
            }),
          ],
        })
      );
    }
  } else if ((author || date) && type?.id !== "letter" && !skipBuiltinTitle) {
    const meta = [author, date].filter(Boolean).join("  ·  ");
    children.push(
      new Paragraph({
        spacing: { after: 280 },
        children: [
          new TextRun({
            text: meta,
            font,
            size: halfPoints(10),
            color: "5B6573",
            italics: true,
          }),
        ],
      })
    );
  }

  let firstBodyParagraph = true;

  for (const block of blocks) {
    if (block.type === "title") {
      if (title) continue;
      children.push(
        new Paragraph({
          heading: HeadingLevel.TITLE,
          alignment:
            type?.id === "academic" ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { after: metaLine ? 80 : 280 },
          children: [
            new TextRun({
              text: block.text,
              bold: true,
              font,
              size: titleSize,
              color: accent,
            }),
          ],
        })
      );
      if (metaLine) {
        children.push(
          new Paragraph({
            alignment:
              type?.id === "academic" ? AlignmentType.CENTER : AlignmentType.LEFT,
            spacing: { after: 360 },
            border: {
              bottom: {
                color: "D9DEE7",
                space: 8,
                style: BorderStyle.SINGLE,
                size: 6,
              },
            },
            children: [
              new TextRun({
                text: metaLine,
                font,
                size: halfPoints(10),
                color: "5B6573",
                italics: true,
              }),
            ],
          })
        );
      }
      continue;
    }

    if (block.type === "heading") {
      const sizes = { 1: 16, 2: 13, 3: 12 };
      children.push(
        new Paragraph({
          heading: headingLevel(block.level),
          spacing: { before: 280, after: 120 },
          children: childrenFromText(block.text, {
            font,
            size: halfPoints(sizes[block.level] || 13),
            bold: true,
            color: accent,
          }),
        })
      );
      firstBodyParagraph = true;
      continue;
    }

    if (block.type === "definition") {
      children.push(
        new Paragraph({
          spacing: { after: 120, line, lineRule: LineRuleType.AUTO },
          children: [
            new TextRun({
              text: `${block.label}:  `,
              bold: true,
              font,
              size: bodySize,
            }),
            ...childrenFromText(block.text, { font, size: bodySize }),
          ],
        })
      );
      continue;
    }

    if (block.type === "equation") {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 160, after: 160 },
          children: [mathFromLatex(block.latex || block.text)],
        })
      );
      continue;
    }

    if (block.type === "memo") {
      children.push(
        new Paragraph({
          spacing: { after: 80, line, lineRule: LineRuleType.AUTO },
          children: [
            new TextRun({
              text: `${block.label}:  `,
              bold: true,
              font,
              size: bodySize,
            }),
            new TextRun({ text: block.text, font, size: bodySize }),
          ],
        })
      );
      continue;
    }

    if (block.type === "salutation") {
      children.push(
        new Paragraph({
          spacing: { before: 200, after: 200, line, lineRule: LineRuleType.AUTO },
          children: childrenFromText(block.text, { font, size: bodySize }),
        })
      );
      firstBodyParagraph = true;
      continue;
    }

    if (block.type === "closing") {
      children.push(
        new Paragraph({
          spacing: { before: 280, after: 80, line, lineRule: LineRuleType.AUTO },
          children: childrenFromText(block.text, { font, size: bodySize }),
        })
      );
      if (author) {
        children.push(new Paragraph({ spacing: { after: 0 }, children: [] }));
        children.push(new Paragraph({ spacing: { after: 0 }, children: [] }));
        children.push(
          new Paragraph({
            spacing: { after: 0 },
            children: [new TextRun({ text: author, font, size: bodySize })],
          })
        );
      }
      continue;
    }

    if (block.type === "bullets") {
      for (const item of block.items) {
        children.push(
          new Paragraph({
            numbering: { reference: "bullets", level: 0 },
            spacing: { after: 80, line, lineRule: LineRuleType.AUTO },
            children: childrenFromText(item, { font, size: bodySize }),
          })
        );
      }
      continue;
    }

    if (block.type === "numbered") {
      for (const item of block.items) {
        children.push(
          new Paragraph({
            numbering: { reference: "numbers", level: 0 },
            spacing: { after: 80, line, lineRule: LineRuleType.AUTO },
            children: childrenFromText(item, { font, size: bodySize }),
          })
        );
      }
      continue;
    }

    if (block.type === "paragraph") {
      const useIndent =
        indent &&
        type?.id !== "letter" &&
        type?.id !== "memo" &&
        !firstBodyParagraph;
      children.push(
        new Paragraph({
          alignment: align,
          indent: useIndent ? { firstLine: indent } : undefined,
          spacing: { after, line, lineRule: LineRuleType.AUTO },
          children: childrenFromText(block.text, { font, size: bodySize }),
        })
      );
      firstBodyParagraph = false;
    }
  }

  if (!children.length) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: " ",
            font,
            size: bodySize,
          }),
        ],
      })
    );
  }

  const headerChildren = [];
  if (includeHeader && (displayTitle || type?.label)) {
    headerChildren.push(
      new Paragraph({
        border: {
          bottom: {
            color: "D9DEE7",
            space: 6,
            style: BorderStyle.SINGLE,
            size: 6,
          },
        },
        tabStops: [{ type: TabStopType.RIGHT, position: page.width - 2880 }],
        children: [
          new TextRun({
            text: displayTitle || type?.label || "",
            font,
            size: halfPoints(9),
            color: "5B6573",
          }),
          ...(date
            ? [
                new TextRun({
                  text: `\t${date}`,
                  font,
                  size: halfPoints(9),
                  color: "8A93A0",
                }),
              ]
            : []),
        ],
      })
    );
  }

  const footerChildren = [];
  if (includePageNumbers) {
    footerChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        border: {
          top: {
            color: "D9DEE7",
            space: 8,
            style: BorderStyle.SINGLE,
            size: 6,
          },
        },
        children: [
          new TextRun({
            text: "Page ",
            font,
            size: halfPoints(9),
            color: "5B6573",
          }),
          new TextRun({
            children: [PageNumber.CURRENT],
            font,
            size: halfPoints(9),
            color: "5B6573",
          }),
        ],
      })
    );
  }

  return new Document({
    creator: author || "Text to Word",
    title: displayTitle || "Document",
    description: "Formatted from pasted text",
    styles: {
      default: {
        document: {
          run: { font, size: bodySize },
          paragraph: {
            spacing: { line, lineRule: LineRuleType.AUTO },
          },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: "bullets",
          levels: [
            {
              level: 0,
              format: "bullet",
              text: "•",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: 720, hanging: 360 },
                },
              },
            },
          ],
        },
        {
          reference: "numbers",
          levels: [
            {
              level: 0,
              format: "decimal",
              text: "%1.",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: 720, hanging: 360 },
                },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: page.width,
              height: page.height,
            },
            margin: {
              top: 1440,
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        headers: headerChildren.length
          ? { default: new Header({ children: headerChildren }) }
          : undefined,
        footers: footerChildren.length
          ? { default: new Footer({ children: footerChildren }) }
          : undefined,
        children,
      },
    ],
  });
}
