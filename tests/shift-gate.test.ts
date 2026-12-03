import { describe, expect, it } from 'vitest';
import { shiftGate } from '../src/lib/shift';

const all = { days: [0, 1, 2, 3, 4, 5, 6], startMin: 0, endMin: 1439, active: true };
const never = { days: [], startMin: 540, endMin: 1020, active: true };

describe('shiftGate', () => {
  it('inside / outside an active shift', () => {
    expect(shiftGate(all, false)).toBe('ok');
    expect(shiftGate(never, false)).toBe('outside');
    expect(shiftGate(never, true)).toBe('outside');
  });
  it('no schedule: allowed unless enforcement is on', () => {
    expect(shiftGate(null, false)).toBe('ok');
    expect(shiftGate(null, true)).toBe('no_shift');
    expect(shiftGate({ ...all, active: false }, false)).toBe('ok');
    expect(shiftGate({ ...all, active: false }, true)).toBe('no_shift');
  });
});
