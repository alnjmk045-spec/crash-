import { describe, it, expect } from 'vitest';
import { levelForPoints, levelThreshold, pointsToNextLevel, POINTS_RULES } from '../src/lib/points';
import { hasPermission, dualApprovalOk, DEPARTMENTS } from '../src/lib/rbac';
import { canTransition, EARNINGS_TRANSITIONS, centsToUsd } from '../src/lib/earnings';
import {
  isQualifiedView,
  looksLikeViewFarming,
  validateGameSubmission,
  gamePointsForScore,
  hashIp,
  viewerKey,
  bucketFor,
  QUALIFIED_VIEW_SECONDS
} from '../src/lib/antifraud';
import { maxScoreFor, minDurationMsFor, publicConfig, scoreQuiz } from '../src/lib/games';

describe('points / levels', () => {
  it('level 0 below the first VIP threshold', () => {
    expect(levelForPoints(0)).toBe(0);
    expect(levelForPoints(-10)).toBe(0);
    expect(levelForPoints(levelThreshold(1) - 1)).toBe(0);
  });

  it('threshold is monotonic across VIP tiers', () => {
    for (let l = 2; l <= 6; l++) {
      expect(levelThreshold(l)).toBeGreaterThan(levelThreshold(l - 1));
    }
    expect(levelThreshold(6)).toBe(21000);
  });

  it('level matches threshold boundaries', () => {
    const t2 = levelThreshold(2);
    expect(levelForPoints(t2 - 1)).toBe(1);
    expect(levelForPoints(t2)).toBe(2);
  });

  it('pointsToNextLevel reports remaining correctly', () => {
    const p = pointsToNextLevel(0);
    expect(p.level).toBe(0);
    expect(p.remaining).toBe(p.nextThreshold);
    expect(pointsToNextLevel(p.nextThreshold).level).toBe(1);
  });

  it('daily game cap is a fixed rule', () => {
    expect(POINTS_RULES.MAX_DAILY_GAME_POINTS).toBe(150);
  });
});

describe('rbac', () => {
  it('root has every permission', () => {
    expect(hasPermission({ id: 'x', role: 'ROOT_ADMIN', isRoot: true }, 'settings.write')).toBe(true);
  });

  it('staff only gets granted permissions', () => {
    const staff = { id: 's', role: 'STAFF' as const, isRoot: false, permissions: ['videos.read'] };
    expect(hasPermission(staff, 'videos.read')).toBe(true);
    expect(hasPermission(staff, 'users.write')).toBe(false);
  });

  it('dual approval requires a different actor', () => {
    expect(dualApprovalOk('a', 'b')).toBe(true);
    expect(dualApprovalOk('a', 'a')).toBe(false);
    expect(dualApprovalOk('a', null)).toBe(false);
    expect(dualApprovalOk('a', undefined)).toBe(false);
  });

  it('every department is least-privilege (no money + settings.write together)', () => {
    for (const d of Object.values(DEPARTMENTS)) {
      const hasMoney = d.permissions.includes('earnings.review') || d.permissions.includes('payouts.review');
      const hasSettingsWrite = d.permissions.includes('settings.write');
      expect(hasMoney && hasSettingsWrite).toBe(false);
    }
  });
});

describe('earnings state machine', () => {
  it('follows PENDING -> VERIFIED -> APPROVED -> PAYABLE -> PAID', () => {
    expect(canTransition('PENDING', 'VERIFIED')).toBe(true);
    expect(canTransition('VERIFIED', 'APPROVED')).toBe(true);
    expect(canTransition('APPROVED', 'PAYABLE')).toBe(true);
    expect(canTransition('PAYABLE', 'PAID')).toBe(true);
  });

  it('forbids skipping states', () => {
    expect(canTransition('PENDING', 'PAID')).toBe(false);
    expect(canTransition('PENDING', 'PAYABLE')).toBe(false);
    expect(canTransition('APPROVED', 'PAID')).toBe(false);
  });

  it('terminal states cannot transition', () => {
    expect(EARNINGS_TRANSITIONS.PAID).toHaveLength(0);
    expect(EARNINGS_TRANSITIONS.REJECTED).toHaveLength(0);
  });

  it('rejection allowed before paid', () => {
    expect(canTransition('PENDING', 'REJECTED')).toBe(true);
    expect(canTransition('APPROVED', 'REJECTED')).toBe(true);
  });

  it('formats cents to USD', () => {
    expect(centsToUsd(12345)).toContain('123.45');
  });
});

describe('anti-fraud: views', () => {
  const base = { watchedSeconds: 5, viewerId: 'viewer', authorId: 'author', userAgent: 'Mozilla/5.0 test' };

  it('accepts a real qualified view', () => {
    expect(isQualifiedView(base)).toBe(true);
  });

  it('rejects too-short views', () => {
    expect(isQualifiedView({ ...base, watchedSeconds: QUALIFIED_VIEW_SECONDS - 1 })).toBe(false);
  });

  it('rejects missing/short user agent', () => {
    expect(isQualifiedView({ ...base, userAgent: '' })).toBe(false);
    expect(isQualifiedView({ ...base, userAgent: 'x' })).toBe(false);
  });

  it('rejects self-views', () => {
    expect(isQualifiedView({ ...base, viewerId: 'author' })).toBe(false);
  });

  it('detects view farming above threshold', () => {
    expect(looksLikeViewFarming(41)).toBe(true);
    expect(looksLikeViewFarming(40)).toBe(false);
  });

  it('hashes IPs deterministically and never stores raw IP', () => {
    expect(hashIp('1.2.3.4')).toBe(hashIp('1.2.3.4'));
    expect(hashIp('1.2.3.4')).not.toBe('1.2.3.4');
  });

  it('viewer key is stable per viewer/bucket', () => {
    const d = new Date('2026-01-01T10:00:00Z');
    expect(viewerKey('u1', '1.2.3.4', 'UA-test-123')).toBe(viewerKey('u1', '1.2.3.4', 'UA-test-123'));
    expect(bucketFor(d)).toBe(bucketFor(new Date('2026-01-01T11:59:00Z')));
    expect(bucketFor(d)).not.toBe(bucketFor(new Date('2026-01-01T13:00:00Z')));
  });
});

describe('anti-fraud: game submissions', () => {
  const now = new Date('2026-01-01T00:00:10Z');
  const base = {
    startedAt: new Date('2026-01-01T00:00:00Z'),
    submittedAt: now,
    expiresAt: new Date('2026-01-01T00:10:00Z'),
    score: 50,
    maxScore: 100,
    minDurationMs: 1000,
    alreadySubmitted: false
  };

  it('accepts a valid submission', () => {
    expect(validateGameSubmission(base).ok).toBe(true);
  });

  it('rejects re-submission', () => {
    const r = validateGameSubmission({ ...base, alreadySubmitted: true });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('ALREADY_SUBMITTED');
  });

  it('rejects expired session', () => {
    const r = validateGameSubmission({ ...base, expiresAt: new Date('2026-01-01T00:00:05Z') });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('SESSION_EXPIRED');
  });

  it('rejects impossible speed', () => {
    const r = validateGameSubmission({ ...base, submittedAt: new Date('2026-01-01T00:00:00.100Z') });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('TOO_FAST');
  });

  it('rejects out-of-range / non-integer scores', () => {
    expect(validateGameSubmission({ ...base, score: 101 }).ok).toBe(false);
    expect(validateGameSubmission({ ...base, score: -1 }).ok).toBe(false);
    expect(validateGameSubmission({ ...base, score: 12.5 }).ok).toBe(false);
  });

  it('game points scale with score and respect cap', () => {
    expect(gamePointsForScore(100, 100, 20, 150)).toBe(20);
    expect(gamePointsForScore(50, 100, 20, 150)).toBe(10);
    expect(gamePointsForScore(100, 100, 500, 150)).toBe(150);
    expect(gamePointsForScore(0, 100, 20, 150)).toBe(0);
  });
});

describe('games scoring', () => {
  const quiz = {
    type: 'QUIZ' as const,
    config: {
      questions: [
        { q: 'a', options: ['1', '2'], answer: 0 },
        { q: 'b', options: ['1', '2'], answer: 1 }
      ]
    }
  };

  it('max score is 10 per question', () => {
    expect(maxScoreFor(quiz)).toBe(20);
  });

  it('min duration scales with question count', () => {
    expect(minDurationMsFor(quiz)).toBe(1400);
  });

  it('public config strips answers', () => {
    const pub = publicConfig(quiz);
    expect(pub.questions?.every((q) => q.answer === -1)).toBe(true);
  });

  it('server-side quiz scoring ignores client claim', () => {
    expect(scoreQuiz(quiz, [0, 1])).toBe(20);
    expect(scoreQuiz(quiz, [1, 0])).toBe(0);
    expect(scoreQuiz(quiz, [0])).toBeNull();
    expect(scoreQuiz(quiz, ['0', 1])).toBe(10);
  });

  it('memory max score = pairs * 10', () => {
    expect(maxScoreFor({ type: 'MEMORY', config: { pairs: 6 } })).toBe(60);
  });
});

import { base32Decode, base32Encode, hotp, verifyTotp, encryptSecret, decryptSecret } from '../src/lib/totp';

describe('totp (RFC 6238)', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  it('matches RFC 6238 SHA-1 test vectors', () => {
    // T=59s -> counter 1 -> 94287082 (8 digits), last 6 digits = 287082
    expect(hotp(secret, 1)).toBe('287082');
    expect(hotp(secret, Math.floor(1111111109 / 30))).toBe('081804');
  });
  it('verifies within the window and rejects others', () => {
    const now = 1111111109 * 1000;
    expect(verifyTotp(secret, '081804', now)).toBe(Math.floor(1111111109 / 30));
    expect(verifyTotp(secret, '000000', now)).toBeNull();
    expect(verifyTotp(secret, 'abc', now)).toBeNull();
  });
  it('base32 roundtrip and secret encryption roundtrip', () => {
    expect(base32Decode(secret).toString()).toBe('12345678901234567890');
    expect(decryptSecret(encryptSecret('ABCDEF'))).toBe('ABCDEF');
  });
});

import { cairoDay, isLive, periodKeyFor, windowStart } from '../src/lib/tasks';

describe('tasks', () => {
  const noon = new Date('2026-12-01T12:00:00.000Z');
  it('daily tasks use the Cairo day, not the UTC day', () => {
    expect(cairoDay(noon)).toBe('2026-12-01');
    expect(periodKeyFor({ kind: 'DAILY' }, noon)).toBe('2026-12-01');
    expect(windowStart({ kind: 'DAILY', startsAt: null }, noon)?.toISOString()).toBe('2026-11-30T22:00:00.000Z');
    // 22:30 UTC is already 00:30 in Cairo, so the member is on the next day
    const lateNight = new Date('2026-12-01T22:30:00.000Z');
    expect(periodKeyFor({ kind: 'DAILY' }, lateNight)).toBe('2026-12-02');
    expect(windowStart({ kind: 'DAILY', startsAt: null }, lateNight)?.toISOString()).toBe('2026-12-01T22:00:00.000Z');
  });
  it('one-time and special tasks claim once', () => {
    expect(periodKeyFor({ kind: 'ONE_TIME' }, noon)).toBe('once');
    expect(periodKeyFor({ kind: 'SPECIAL' }, noon)).toBe('once');
    expect(windowStart({ kind: 'ONE_TIME', startsAt: null }, noon)).toBeNull();
  });
  it('respects active flag and start/end dates', () => {
    expect(isLive({ active: false, startsAt: null, endsAt: null }, noon)).toBe(false);
    expect(isLive({ active: true, startsAt: new Date('2026-12-02T00:00:00Z'), endsAt: null }, noon)).toBe(false);
    expect(isLive({ active: true, startsAt: null, endsAt: new Date('2026-11-30T00:00:00Z') }, noon)).toBe(false);
    expect(isLive({ active: true, startsAt: null, endsAt: null }, noon)).toBe(true);
  });
});
