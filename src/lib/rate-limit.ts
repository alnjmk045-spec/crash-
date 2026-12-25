import { prisma } from './db';
import { ApiError } from './http';
import { hashIp } from './antifraud';

/**
 * The address as it may appear in a counter key: a salted hash, never the
 * address itself. The hash keeps the uniqueness the limiter needs, and the
 * full IP then exists in no table of ours.
 */
export function ipKey(ip: string | null | undefined): string {
  return ip ? hashIp(ip) : 'no-ip';
}

/**
 * Durable fixed-window rate limiter backed by Postgres so it works across
 * serverless instances. For very high traffic, swap for Upstash Redis.
 */
export async function checkRateLimit(key: string, limit: number, windowSec: number): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowSec * 1000);
  const record = await prisma.rateLimit.findUnique({ where: { key } });
  if (!record || record.expiresAt < now) {
    await prisma.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, expiresAt },
      update: { count: 1, expiresAt }
    });
    return;
  }
  if (record.count >= limit) {
    throw new ApiError(429, 'محاولات كثيرة، حاول لاحقًا / Too many requests', 'RATE_LIMITED');
  }
  await prisma.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
}
