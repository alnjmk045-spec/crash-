import { describe, expect, it } from 'vitest';
import { MESSAGE_MAX, MESSAGE_MIN, cleanMessageBody } from '@/lib/partner/messages';

describe('partner message body', () => {
  it('trims surrounding whitespace', () => {
    expect(cleanMessageBody('  محتاج أعرف عمولتي  ')).toBe('محتاج أعرف عمولتي');
  });

  it('collapses trailing spaces before a newline', () => {
    expect(cleanMessageBody('سطر اول   \nسطر تاني')).toBe('سطر اول\nسطر تاني');
  });

  it('refuses a body shorter than the minimum', () => {
    expect(() => cleanMessageBody('a'.repeat(MESSAGE_MIN - 1))).toThrowError();
  });

  it('accepts exactly the minimum', () => {
    expect(cleanMessageBody('a'.repeat(MESSAGE_MIN))).toHaveLength(MESSAGE_MIN);
  });

  it('refuses a body over the maximum', () => {
    expect(() => cleanMessageBody('a'.repeat(MESSAGE_MAX + 1))).toThrowError();
  });

  it('accepts exactly the maximum', () => {
    expect(cleanMessageBody('a'.repeat(MESSAGE_MAX))).toHaveLength(MESSAGE_MAX);
  });

  it('refuses a body that is only whitespace', () => {
    expect(() => cleanMessageBody('      ')).toThrowError();
  });
});
