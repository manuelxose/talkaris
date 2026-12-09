/**
 * M4.1: CSV for exports. Every cell is quoted with inner quotes doubled, so commas, quotes and line breaks
 * stay inside their cell; text that a spreadsheet would run as a formula (= + - @ tab, CR) gets a leading
 * apostrophe. Dates go out as ISO 8601 and objects as JSON. A UTF-8 BOM lets Excel read accents.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '""';
  let text = value instanceof Date ? value.toISOString() : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return "﻿" + [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
