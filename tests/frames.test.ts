import { describe, expect, it } from 'vitest';
import { FRAMES, frameByCode, unlockedFrameCodes } from '../src/lib/frames';

describe('avatar frames', () => {
  it('resolves known codes and rejects unknown ones', () => {
    expect(frameByCode('gold')?.nameEn).toBe('Gold frame');
    expect(frameByCode('nope')).toBeNull();
    expect(frameByCode(null)).toBeNull();
  });

  it('unlocks achievement frames only with the achievement', () => {
    const user = { pointsBalance: 0, role: 'USER', isRoot: false };
    expect(unlockedFrameCodes(user, new Set())).not.toContain('bronze');
    expect(unlockedFrameCodes(user, new Set(['first_game']))).toContain('bronze');
    expect(unlockedFrameCodes(user, new Set(['first_game']))).not.toContain('gold');
  });

  it('unlocks VIP frames by level', () => {
    const base = { role: 'USER', isRoot: false };
    expect(unlockedFrameCodes({ ...base, pointsBalance: 0 }, new Set())).not.toContain('silver');
    expect(unlockedFrameCodes({ ...base, pointsBalance: 1000 }, new Set())).toContain('silver');
  });

  it('gives the crown frame to staff and root only', () => {
    expect(unlockedFrameCodes({ pointsBalance: 0, role: 'USER', isRoot: false }, new Set())).not.toContain('crown');
    expect(unlockedFrameCodes({ pointsBalance: 0, role: 'STAFF', isRoot: false }, new Set())).toContain('crown');
    expect(unlockedFrameCodes({ pointsBalance: 0, role: 'USER', isRoot: true }, new Set())).toContain('crown');
  });

  it('every frame has Arabic copy and a ring style', () => {
    for (const f of FRAMES) {
      expect(f.nameAr.length).toBeGreaterThan(0);
      expect(f.ring).toContain('from-');
      expect(f.unlockHintAr.length).toBeGreaterThan(0);
    }
  });
});
