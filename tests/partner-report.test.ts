import { describe, expect, it } from 'vitest';
import { csvCell, csvRow } from '@/lib/partner/csv';
import { PARTNER_DEPARTMENTS, departmentsFor } from '@/lib/partner/departments';

describe('csv escaping', () => {
  it('leaves a plain value alone', () => {
    expect(csvCell('QA123')).toBe('QA123');
    expect(csvCell(42)).toBe('42');
  });

  it('quotes a value with a comma so the columns do not shift', () => {
    expect(csvCell('Cairo, EG')).toBe('"Cairo, EG"');
  });

  it('doubles an inner quote', () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });

  it('quotes a value with a newline', () => {
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"');
  });

  it('renders null and undefined as empty cells, not the word', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });

  it('joins cells with commas', () => {
    expect(csvRow(['a', 1, null])).toBe('a,1,');
  });
});

describe('partner departments', () => {
  it('covers the four desks the partner work is split across', () => {
    expect(PARTNER_DEPARTMENTS.map((d) => d.id)).toEqual(['partners', 'agents', 'commissions', 'settlements']);
  });

  it('maps a read-only permission to the settlements desk only', () => {
    const desks = departmentsFor(['earnings.read']).map((d) => d.id);
    expect(desks).toEqual(['settlements']);
  });

  it('maps the review permission to the financial reviewer', () => {
    expect(departmentsFor(['earnings.review']).map((d) => d.id)).toContain('commissions');
  });

  it('gives nobody a desk without a permission', () => {
    expect(departmentsFor([])).toEqual([]);
    expect(departmentsFor(['unrelated.key'])).toEqual([]);
  });
});
