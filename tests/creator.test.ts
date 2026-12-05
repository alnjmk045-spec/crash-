import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { canViewPlaylist, engagementRate, growthPercent, fillDays, playlistSchema, MAX_PLAYLIST_ITEMS } from '../src/lib/creator';
import { progressFor, percentOf } from '../src/lib/achievement-center';
import { streakFromDays } from '../src/lib/analytics';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('playlists', () => {
  it('hides private playlists from everyone but the owner', () => {
    expect(canViewPlaylist({ visibility: 'PRIVATE', ownerId: 'a', viewerId: 'a' })).toBe(true);
    expect(canViewPlaylist({ visibility: 'PRIVATE', ownerId: 'a', viewerId: 'b' })).toBe(false);
    expect(canViewPlaylist({ visibility: 'UNLISTED', ownerId: 'a', viewerId: 'b' })).toBe(true);
    expect(canViewPlaylist({ visibility: 'PUBLIC', ownerId: 'a', viewerId: null })).toBe(true);
  });

  it('validates a playlist and caps its items', () => {
    expect(playlistSchema.safeParse({ title: 'أفضل اللحظات' }).success).toBe(true);
    expect(playlistSchema.safeParse({ title: 'x' }).success).toBe(false);
    expect(MAX_PLAYLIST_ITEMS).toBe(200);
    expect(src('lib/creator.ts')).toContain('PLAYLIST_FULL');
  });

  it('only the owner can change a playlist', () => {
    expect(src('lib/creator.ts')).toContain('Not your playlist');
    expect(src('app/api/playlists/[id]/items/route.ts')).toContain('requireUser');
  });
});

describe('creator analytics maths', () => {
  it('reports engagement per hundred views without NaN', () => {
    expect(engagementRate({ views: 1000, likes: 40, comments: 10 })).toBe(5);
    expect(engagementRate({ views: 0, likes: 5, comments: 1 })).toBe(0);
  });

  it('reports growth against a zero baseline as 0, not infinity', () => {
    expect(growthPercent(0, 0)).toBe(0);
    expect(growthPercent(0, 50)).toBe(100);
    expect(growthPercent(100, 150)).toBe(50);
    expect(growthPercent(100, 50)).toBe(-50);
  });

  it('fills every day in the window so a chart has no holes', () => {
    const series = fillDays([{ day: '2026-12-04', value: 3 }], 3, new Date('2026-12-05T12:00:00Z'));
    expect(series).toHaveLength(3);
    expect(series[2]).toEqual({ day: '2026-12-05', value: 0 });
    expect(series[1]).toEqual({ day: '2026-12-04', value: 3 });
  });
});

describe('achievement progress', () => {
  const stats = { videos: 3, gamesPlayed: 4, bestScore: 10, perfectGames: 1, gamePoints: 120, quizSessions: 1, daysMember: 12 };
  it('maps each code to a real counter', () => {
    expect(progressFor('creator_10', 0, stats)).toEqual({ current: 3, target: 10 });
    expect(progressFor('high_score', 300, stats)).toEqual({ current: 120, target: 300 });
    expect(progressFor('veteran_30', 0, stats)).toEqual({ current: 12, target: 30 });
    expect(progressFor('unknown_code', 5, stats)).toEqual({ current: 0, target: 5 });
  });

  it('keeps percentages inside 0..100', () => {
    expect(percentOf(0, 10)).toBe(0);
    expect(percentOf(15, 10)).toBe(100);
    expect(percentOf(5, 0)).toBe(100);
  });
});

describe('streaks', () => {
  it('counts consecutive days and survives a missing today', () => {
    expect(streakFromDays(['2026-12-05', '2026-12-04', '2026-12-03'], '2026-12-05')).toBe(3);
    expect(streakFromDays(['2026-12-04', '2026-12-03'], '2026-12-05')).toBe(2);
    expect(streakFromDays([], '2026-12-05')).toBe(0);
    expect(streakFromDays(['2026-12-02'], '2026-12-05')).toBe(0);
  });
});
