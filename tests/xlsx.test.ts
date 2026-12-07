import { describe, expect, it } from 'vitest';
import { buildXlsx, colName, columnWidths, crc32, sheetXml, xmlEscape } from '@/lib/xlsx';

describe('xlsx writer', () => {
  it('names columns the way a spreadsheet does', () => {
    expect(colName(0)).toBe('A');
    expect(colName(25)).toBe('Z');
    expect(colName(26)).toBe('AA');
    expect(colName(27)).toBe('AB');
    expect(colName(51)).toBe('AZ');
  });

  it('escapes the characters that would break the sheet', () => {
    expect(xmlEscape('a & b < c > d "e"')).toBe('a &amp; b &lt; c &gt; d &quot;e&quot;');
  });

  it('writes numbers as numbers and text as text', () => {
    const xml = sheetXml([
      ['code', 'points'],
      ['QA1', 1250]
    ]);
    expect(xml).toContain('<c r="B2"><v>1250</v></c>');
    expect(xml).toContain('<c r="A2" t="inlineStr"><is><t xml:space="preserve">QA1</t></is></c>');
  });

  it('keeps Arabic as text, not as a number or an empty cell', () => {
    const xml = sheetXml([['أحمد مصطفى', 0]]);
    expect(xml).toContain('أحمد مصطفى');
    expect(xml).toContain('<c r="B1"><v>0</v></c>');
  });

  it('leaves empty cells out instead of writing blanks', () => {
    const xml = sheetXml([['a', null, 'c']]);
    expect(xml).not.toContain('r="B1"');
    expect(xml).toContain('r="C1"');
  });

  it('sizes a column from its longest cell', () => {
    const widths = columnWidths([['short', 'a-much-longer-value'], ['x', 'y']]);
    expect(widths[0]).toBeGreaterThan(5);
    expect(widths[1]).toBeGreaterThan(widths[0]);
  });

  it('produces a zip archive Excel recognises', () => {
    const file = buildXlsx('الشركاء', [['code', 'points'], ['QA1', 10]]);
    expect(file.subarray(0, 2).toString('utf8')).toBe('PK');
    expect(file.includes(Buffer.from('xl/worksheets/sheet1.xml', 'utf8'))).toBe(true);
    // Five parts, as counted in the zip's end-of-central-directory record.
    expect(file.readUInt16LE(file.length - 14)).toBe(5);
  });

  it('computes the crc the zip needs', () => {
    expect(crc32(Buffer.from('123456789', 'utf8'))).toBe(0xcbf43926);
  });
});
