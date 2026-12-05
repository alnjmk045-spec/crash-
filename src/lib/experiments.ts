/**
 * FORTRESS EXPERIMENTS.
 *
 * Assignment is deterministic: the same user always lands in the same variant
 * for the same experiment, with no stored state needed. Exposure is recorded
 * once per user and experiment when `getVariant` runs, which is the only thing
 * the app has to call.
 *
 * The readout counts a whitelisted metric among exposed users. It is a direct
 * count, not a significance test, and the page says so.
 */
import { prisma } from './db';

export const METRICS = {
  signups: 'تسجيلات جديدة',
  views: 'مشاهدات',
  qualified_views: 'مشاهدات مؤهّلة',
  uploads: 'بوستات مرفوعة',
  tickets: 'تذاكر دعم',
  purchases: 'طلبات شراء'
} as const;

export type MetricKey = keyof typeof METRICS;

/** FNV-1a over `key:userId`, stable across processes and deploys. */
export function bucketFor(key: string, userId: string): number {
  const input = `${key}:${userId}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % 100;
}

export function pickVariant(bucket: number, variants: string[], split: number[]): string {
  let cursor = 0;
  for (let i = 0; i < variants.length; i += 1) {
    cursor += split[i] ?? 0;
    if (bucket < cursor) return variants[i];
  }
  return variants[variants.length - 1] ?? 'control';
}

/** Assignment + one exposure row. Safe to call on every render. */
export async function getVariant(experimentKey: string, userId: string): Promise<string | null> {
  const experiment = await prisma.experiment.findUnique({ where: { key: experimentKey } }).catch(() => null);
  if (!experiment || experiment.status !== 'RUNNING') return null;
  const variant = pickVariant(bucketFor(experiment.key, userId), experiment.variants, experiment.split);
  await prisma.experimentExposure
    .upsert({
      where: { experimentId_userId: { experimentId: experiment.id, userId } },
      create: { experimentId: experiment.id, userId, variant },
      update: {}
    })
    .catch(() => null);
  return variant;
}

/** Metric count for a set of users inside the experiment window. */
export async function countMetric(metric: MetricKey, userIds: string[], from: Date, to: Date): Promise<number> {
  if (userIds.length === 0) return 0;
  const where = { userId: { in: userIds }, createdAt: { gte: from, lte: to } };
  switch (metric) {
    case 'signups':
      return prisma.user.count({ where: { id: { in: userIds }, createdAt: { gte: from, lte: to } } });
    case 'views':
      return prisma.viewEvent.count({ where });
    case 'qualified_views':
      return prisma.viewEvent.count({ where: { ...where, qualified: true } });
    case 'uploads':
      return prisma.video.count({ where });
    case 'tickets':
      return prisma.supportTicket.count({ where });
    case 'purchases':
      return prisma.paymentOrder.count({ where });
    default:
      return 0;
  }
}
