import { prisma } from './db';
import { getSettings } from './settings';
import { applyEntry } from './wallet';
import { cairoDayKey } from './metrics';
import { ApiError } from './http';

/**
 * The daily wheel and its streak.
 *
 * The prize is a random amount, so it must not land in the balance that
 * converts to EGP. It pays into the REWARD wallet instead: a separate ledger
 * that cannot be redeemed, withdrawn, transferred into the redeemable balance,
 * or spent on another spin. It buys cosmetics in the points store and nothing
 * else. The owner ruled out chance games with a cash payout; a wheel paying
 * redeemable points would walk straight around that rule.
 *
 * Two rules hold the whole thing up:
 *   1. The day is the Cairo calendar day, computed on the server. A member in
 *      Alexandria at 1am is on the same Cairo day as at 11pm, so the unique
 *      (userId, day) row is what stops a second spin, not a device clock.
 *   2. The server picks the tier and writes the points before the screen moves.
 *      The browser animates to a result it did not choose.
 *
 * The amounts are the owner's, not the code's: the tiers, the streak bonuses
 * and the switch all live in platform settings. With no tiers set the wheel
 * refuses to spin rather than inventing a prize.
 */

export type WheelTier = { label: string; points: number; weight: number };
export type StreakBonus = { day: number; points: number };

const DAY_MS = 86_400_000;

/** The Cairo day before `day` (YYYY-MM-DD), as a day key. */
export function previousDay(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
}

function objects(raw: unknown): Record<string, unknown>[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((t) => (t && typeof t === 'object' ? (t as Record<string, unknown>) : null))
    .filter((t): t is Record<string, unknown> => Boolean(t));
}

/** Tiers as the settings hold them, dropping anything that cannot pay out. */
export function parseTiers(raw: unknown): WheelTier[] {
  return objects(raw)
    .map((t) => ({
      label: typeof t.label === 'string' ? t.label : '',
      points: Number(t.points),
      weight: Number(t.weight)
    }))
    .filter((t) => Number.isFinite(t.points) && t.points >= 0 && Number.isFinite(t.weight) && t.weight > 0);
}

/** Streak milestones, in the order the streak reaches them. */
export function parseBonuses(raw: unknown): StreakBonus[] {
  return objects(raw)
    .map((b) => ({ day: Number(b.day), points: Number(b.points) }))
    .filter((b) => Number.isInteger(b.day) && b.day > 0 && Number.isFinite(b.points) && b.points > 0)
    .sort((a, b) => a.day - b.day);
}

/**
 * Which tier a roll lands on. `roll` is [0, 1): the server takes it from the
 * system's own random source, never from the request.
 */
export function pickTier(tiers: WheelTier[], roll: number): number {
  const total = tiers.reduce((n, t) => n + t.weight, 0);
  if (total <= 0) return 0;
  let target = Math.min(Math.max(roll, 0), 0.999999999) * total;
  for (let i = 0; i < tiers.length; i += 1) {
    target -= tiers[i]!.weight;
    if (target < 0) return i;
  }
  return tiers.length - 1;
}

/** The bonus that lands exactly on this streak day, if a milestone is set there. */
export function bonusFor(streak: number, bonuses: StreakBonus[]): number {
  return bonuses.find((b) => b.day === streak)?.points ?? 0;
}

/** Consecutive spun days ending at `endDay` (inclusive). */
export function computeStreak(spunDays: Set<string>, endDay: string): number {
  let n = 0;
  let day = endDay;
  while (spunDays.has(day)) {
    n += 1;
    day = previousDay(day);
  }
  return n;
}

/** The next Cairo midnight, to the minute: when the next spin opens. */
export function nextCairoMidnight(now: Date = new Date()): Date {
  const today = cairoDayKey(now);
  let t = now.getTime();
  for (let i = 0; i < 26 * 60; i += 1) {
    t += 60_000;
    if (cairoDayKey(new Date(t)) !== today) return new Date(Math.floor(t / 60_000) * 60_000);
  }
  return new Date(t);
}

export type WheelState = {
  enabled: boolean;
  /** False when the owner has not set the prizes yet: the wheel has nothing to pay. */
  ready: boolean;
  tiers: WheelTier[];
  streakBonuses: StreakBonus[];
  day: string;
  canSpin: boolean;
  spunToday: { points: number; bonusPoints: number; tierIndex: number } | null;
  streak: number;
  /** The streak a spin right now would land on. */
  nextStreak: number;
  nextBonus: number;
  nextResetAt: string;
};

export async function wheelState(userId: string): Promise<WheelState> {
  const settings = await getSettings();
  const tiers = parseTiers(settings.wheelTiers);
  const streakBonuses = parseBonuses(settings.streakBonuses);
  const day = cairoDayKey();

  const recent = await prisma.wheelSpin.findMany({
    where: { userId },
    orderBy: { day: 'desc' },
    take: 400,
    select: { day: true, points: true, bonusPoints: true, tierIndex: true, streak: true }
  });

  const today = recent.find((s) => s.day === day) ?? null;
  const spunDays = new Set(recent.map((s) => s.day));
  // The streak is alive while the last spin was today or yesterday.
  const yesterday = previousDay(day);
  const streak = today ? computeStreak(spunDays, day) : spunDays.has(yesterday) ? computeStreak(spunDays, yesterday) : 0;
  const nextStreak = streak + 1;

  return {
    enabled: Boolean(settings.wheelEnabled),
    ready: tiers.length > 0,
    tiers,
    streakBonuses,
    day,
    canSpin: Boolean(settings.wheelEnabled) && tiers.length > 0 && !today,
    spunToday: today ? { points: today.points, bonusPoints: today.bonusPoints, tierIndex: today.tierIndex } : null,
    streak,
    nextStreak,
    nextBonus: bonusFor(nextStreak, streakBonuses),
    nextResetAt: nextCairoMidnight().toISOString()
  };
}

export type SpinResult = {
  day: string;
  tierIndex: number;
  points: number;
  bonusPoints: number;
  streak: number;
  /** The REWARD wallet after the spin. Never the redeemable points balance. */
  rewardBalanceAfter: number | null;
};

export async function spinWheel(userId: string): Promise<SpinResult> {
  const settings = await getSettings();
  if (!settings.wheelEnabled) throw new ApiError(403, 'العجلة مقفولة حاليًا', 'WHEEL_CLOSED');
  const tiers = parseTiers(settings.wheelTiers);
  if (tiers.length === 0) throw new ApiError(409, 'العجلة لسه من غير جوايز محددة', 'WHEEL_NO_PRIZES');

  const day = cairoDayKey();
  const already = await prisma.wheelSpin.findUnique({ where: { userId_day: { userId, day } } });
  if (already) throw new ApiError(409, 'خدت لفة النهارده، استنى بكرة', 'ALREADY_SPUN');

  const tierIndex = pickTier(tiers, Math.random());
  const tier = tiers[tierIndex]!;

  const yesterday = await prisma.wheelSpin.findUnique({
    where: { userId_day: { userId, day: previousDay(day) } },
    select: { streak: true }
  });
  const streak = (yesterday?.streak ?? 0) + 1;
  const bonusPoints = bonusFor(streak, parseBonuses(settings.streakBonuses));

  // The unique row is the lock: two requests racing for the same Cairo day end
  // with one row, and the loser is told it already spun.
  let spin;
  try {
    spin = await prisma.wheelSpin.create({
      data: { userId, day, tierIndex, points: tier.points, streak, bonusPoints }
    });
  } catch {
    throw new ApiError(409, 'خدت لفة النهارده، استنى بكرة', 'ALREADY_SPUN');
  }

  const total = tier.points + bonusPoints;
  let rewardBalanceAfter: number | null = null;
  if (total > 0) {
    const result = await applyEntry({
      userId,
      kind: 'REWARD',
      delta: total,
      reason: 'WHEEL_PRIZE',
      refType: 'wheel',
      refId: spin.id,
      note: `عجلة ${day}`,
      idempotencyKey: `wheel:${userId}:${day}`
    });
    rewardBalanceAfter = result.balance;
    if (result.entryId) {
      await prisma.wheelSpin.update({ where: { id: spin.id }, data: { ledgerId: result.entryId } });
    }
  }

  return { day, tierIndex, points: tier.points, bonusPoints, streak, rewardBalanceAfter };
}
