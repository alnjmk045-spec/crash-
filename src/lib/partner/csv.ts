/**
 * CSV helpers for the partner report. Kept out of the route so they can be
 * tested without a database: quoting is where CSV exports usually break, and
 * an export that mangles a comma silently corrupts the numbers beside it.
 */

/** Escapes one CSV cell. */
export function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** One CSV line from cells. */
export function csvRow(cells: (string | number | null | undefined)[]): string {
  return cells.map(csvCell).join(',');
}
