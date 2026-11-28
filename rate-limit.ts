import { prisma } from './db';
import { ApiError } from './http';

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
