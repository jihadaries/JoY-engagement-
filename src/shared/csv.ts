// CSV helpers for organizer import and export.

/**
 * Neutralise spreadsheet formula injection: a cell that starts with = + - @ or a
 * tab/CR is prefixed with an apostrophe so Excel/Sheets show it as text.
 */
export function escapeFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function quote(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Build a UTF-8 CSV with BOM (so Excel shows Arabic correctly) and CRLF line endings. */
export function toCsv(rows: (string | number | boolean | null | undefined)[][]): string {
  const body = rows
    .map((row) =>
      row
        .map((cell) => {
          if (cell === null || cell === undefined) return "";
          if (typeof cell === "number" || typeof cell === "boolean") return String(cell);
          return quote(escapeFormula(cell));
        })
        .join(","),
    )
    .join("\r\n");
  return "\uFEFF" + body + "\r\n";
}

/** RFC 4180 parser: quoted fields, doubled quotes, CRLF/LF, optional BOM. Blank lines skipped. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}
