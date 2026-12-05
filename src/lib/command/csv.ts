/**
 * CSV for the COMMAND CENTER exports.
 *
 * Two things matter here beyond quoting: Excel needs a UTF-8 BOM to show
 * Arabic correctly, and a cell that starts with = + - @ is a formula to Excel,
 * so it gets a leading apostrophe (CSV injection guard).
 */
export const CSV_BOM = '\uFEFF';

const RISKY_PREFIX = /^[=+\-@\t\r]/;

export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (RISKY_PREFIX.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export type CsvColumn = { key: string; label: string };

export function toCsv(columns: CsvColumn[], rows: Record<string, unknown>[]): string {
  const head = columns.map((c) => csvEscape(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => csvEscape(row[c.key])).join(','));
  return `${CSV_BOM}${[head, ...body].join('\r\n')}\r\n`;
}

/** Safe download filename: ascii, no spaces, no path characters. */
export function exportFilename(screen: string, range: string, at: Date = new Date()): string {
  const stamp = at.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const safe = screen.replace(/[^a-z0-9-]/gi, '');
  return `fortress-command-${safe || 'screen'}-${range}-${stamp}.csv`;
}
