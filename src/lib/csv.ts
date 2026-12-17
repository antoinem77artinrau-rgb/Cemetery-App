/** Builds a CSV file that opens cleanly in Excel, Google Sheets and Numbers. */
export function toCsv(rows: Record<string, unknown>[], columns: string[]) {
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    let s = String(v);
    // Stop spreadsheet apps from treating text as a formula.
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.join(","), ...rows.map((r) => columns.map((c) => esc(r[c])).join(","))];
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
