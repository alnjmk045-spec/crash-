import { prisma } from './db';

/**
 * The member-facing side of rewarded video.
 *
 * The ad itself only exists in the native Android wrapper, and points are only
 * credited by Google's server-side verification callback. This module decides
 * whether the surface is open at all: it ships OFF, and stays off until someone
 * turns on `ads.rewardedEnabled` after a network is actually serving ads.
 */

export const REWARDED_ENABLED_SETTING = 'ads.rewardedEnabled';

/** The surface is closed unless the setting says otherwise. */
export async function rewardedEnabled(): Promise<boolean> {
  const row = await prisma.setting.findUnique({ where: { key: REWARDED_ENABLED_SETTING } }).catch(() => null);
  const value = row?.value;
  return value === 'true' || value === '1';
}

export type RewardedStateInput = {
  enabled: boolean;
  configured: boolean;
  remainingToday: number;
  cooldownUntil: string | null;
  now?: Date;
};

export type RewardedState = {
  available: boolean;
  reason: 'OPEN' | 'OFF' | 'NOT_CONFIGURED' | 'DAILY_CAP' | 'COOLDOWN';
  secondsLeft: number;
};

/** One place that decides whether a member can watch now, and why not. */
export function rewardedState(input: RewardedStateInput): RewardedState {
  const now = input.now ?? new Date();
  if (!input.enabled) return { available: false, reason: 'OFF', secondsLeft: 0 };
  if (!input.configured) return { available: false, reason: 'NOT_CONFIGURED', secondsLeft: 0 };
  if (input.remainingToday <= 0) return { available: false, reason: 'DAILY_CAP', secondsLeft: 0 };
  if (input.cooldownUntil) {
    const left = Math.ceil((new Date(input.cooldownUntil).getTime() - now.getTime()) / 1000);
    if (left > 0) return { available: false, reason: 'COOLDOWN', secondsLeft: left };
  }
  return { available: true, reason: 'OPEN', secondsLeft: 0 };
}
