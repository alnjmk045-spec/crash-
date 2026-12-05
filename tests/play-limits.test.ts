import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BREAK_AFTER_MINUTES,
  DEFAULT_DAILY_PLAY_MINUTES,
  playLimits,
  playWindow
} from '../src/lib/play-limits';

const MIN = 60_000;

describe('responsible play', () => {
  it('defaults to a two-hour day and a break every three quarters of an hour', () => {
    const limits = playLimits({});
    expect(limits.dailyMinutes).toBe(DEFAULT_DAILY_PLAY_MINUTES);
    expect(limits.breakAfterMinutes).toBe(DEFAULT_BREAK_AFTER_MINUTES);
  });

  it('can be tuned from the environment, and never suggests a break longer than the day', () => {
    expect(playLimits({ PLAY_DAILY_MINUTES: '30', PLAY_BREAK_MINUTES: '10' })).toEqual({
      dailyMinutes: 30,
      breakAfterMinutes: 10
    });
    expect(playLimits({ PLAY_DAILY_MINUTES: '30', PLAY_BREAK_MINUTES: '90' }).breakAfterMinutes).toBe(30);
  });

  it('ignores nonsense instead of handing out an unlimited day', () => {
    const limits = playLimits({ PLAY_DAILY_MINUTES: '0', PLAY_BREAK_MINUTES: 'abc' });
    expect(limits.dailyMinutes).toBe(DEFAULT_DAILY_PLAY_MINUTES);
    expect(limits.breakAfterMinutes).toBe(DEFAULT_BREAK_AFTER_MINUTES);
  });

  it('reports real minutes played and what is left', () => {
    const w = playWindow({ playedMs: 20 * MIN, sessions: 3 }, { dailyMinutes: 120, breakAfterMinutes: 45 });
    expect(w.playedMinutes).toBe(20);
    expect(w.remainingMinutes).toBe(100);
    expect(w.budgetSpent).toBe(false);
    expect(w.breakDue).toBe(false);
    expect(w.sessions).toBe(3);
  });

  it('suggests a break after a long stretch and stops the budget at zero', () => {
    const limits = { dailyMinutes: 60, breakAfterMinutes: 45 };
    expect(playWindow({ playedMs: 45 * MIN, sessions: 1 }, limits).breakDue).toBe(true);
    const spent = playWindow({ playedMs: 90 * MIN, sessions: 4 }, limits);
    expect(spent.remainingMinutes).toBe(0);
    expect(spent.budgetSpent).toBe(true);
  });

  it('treats missing or negative data as zero, never as a credit', () => {
    const w = playWindow({ playedMs: -5000, sessions: -2 }, { dailyMinutes: 60, breakAfterMinutes: 45 });
    expect(w.playedMinutes).toBe(0);
    expect(w.sessions).toBe(0);
    expect(w.remainingMinutes).toBe(60);
  });
});
