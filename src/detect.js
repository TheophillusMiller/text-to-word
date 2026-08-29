export function detectDocumentType(text, blocks) {
  const raw = text || "";
  const lower = raw.toLowerCase();
  const types = [];

  const hasSalutation = blocks.some((b) => b.type === "salutation");
  const hasClosing = blocks.some((b) => b.type === "closing");
  const hasMemo = blocks.some((b) => b.type === "memo");
  const headingCount = blocks.filter((b) => b.type === "heading").length;
  const hasCite = /\([A-Z][A-Za-z-]+,\s*\d{4}\)|et al\.|ibid\.|\[\d+]/.test(raw);
  const hasAbstract = /^\s*abstract\b/im.test(raw);
  const hasLatexMath = /\$[^$]+\$|\\frac\b|\\le\b|\\land\b|\\neg\b|\\lor\b/.test(raw);
  const hasProblem = /^problem\s+[A-Z0-9]/im.test(raw);
  const hasReportWords =
    /\b(executive summary|findings|recommendation|methodology|scope|appendix)\b/i.test(
      raw
    );

  if (hasMemo || /^\s*memo(randum)?\b/im.test(raw)) {
    types.push({ id: "memo", label: "Memo", score: 8 });
  }
  if (hasSalutation || hasClosing) {
    types.push({
      id: "letter",
      label: "Letter",
      score: (hasSalutation ? 4 : 0) + (hasClosing ? 4 : 0) + 1,
    });
  }
  if (hasAbstract || hasCite || hasLatexMath || hasProblem) {
    types.push({
      id: "academic",
      label: "Academic",
      score:
        (hasAbstract ? 5 : 0) +
        (hasCite ? 3 : 0) +
        (hasLatexMath ? 6 : 0) +
        (hasProblem ? 5 : 0),
    });
  }
  if (hasReportWords || headingCount >= 2) {
    types.push({
      id: "report",
      label: "Report",
      score: (hasReportWords ? 5 : 0) + headingCount,
    });
  }

  if (!types.length) {
    if (blocks.filter((b) => b.type === "paragraph").length >= 3) {
      return {
        id: "article",
        label: "Article",
        reason: "Several paragraphs — formatted as a clean article.",
      };
    }
    return {
      id: "document",
      label: "Document",
      reason: "General prose — professional body text, headings if present.",
    };
  }

  types.sort((a, b) => b.score - a.score);
  const best = types[0];
  const reasons = {
    letter: "Detected a greeting or sign-off — laid out as a letter.",
    memo: "Detected To/From/Subject fields — laid out as a memo.",
    academic: "Detected math or problem text — symbols and equations are converted.",
    report: "Detected report sections or multiple headings.",
  };

  return {
    id: best.id,
    label: best.label,
    reason: reasons[best.id],
  };
}

export function defaultOptionsForType(typeId, hasMyanmarScript) {
  const myanmar = hasMyanmarScript
    ? { font: "Myanmar Text", bodySize: 13 }
    : null;

  const map = {
    letter: {
      font: "Calibri",
      bodySize: 11,
      spacing: "1.15",
      align: "left",
      indent: false,
      paper: "a4",
    },
    memo: {
      font: "Calibri",
      bodySize: 11,
      spacing: "1.15",
      align: "left",
      indent: false,
      paper: "a4",
    },
    academic: {
      font: "Cambria",
      bodySize: 12,
      spacing: "1.15",
      align: "left",
      indent: false,
      paper: "a4",
    },
    report: {
      font: "Calibri",
      bodySize: 11,
      spacing: "1.15",
      align: "left",
      indent: false,
      paper: "a4",
    },
    article: {
      font: "Calibri",
      bodySize: 11,
      spacing: "1.15",
      align: "left",
      indent: false,
      paper: "a4",
    },
    document: {
      font: "Calibri",
      bodySize: 11,
      spacing: "1.15",
      align: "left",
      indent: false,
      paper: "a4",
    },
  };

  const base = map[typeId] || map.document;
  return myanmar ? { ...base, ...myanmar } : { ...base };
}
