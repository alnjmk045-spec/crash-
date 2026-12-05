/**
 * COMMAND CENTER aggregate and series primitives.
 *
 * One place that turns the database into the numbers the console shows, so two
 * cards can never disagree about what "this range" means. Nothing here writes.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { money, type Row } from './types';
import type { Bucket } from './range';

/** Round-trip time of a trivial query, or -1 when the database is unreachable. */
export async function dbLatency(): Promise<number> {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Date.now() - started;
  } catch {
    return -1;
  }
}

/** Tables the series helper is allowed to read. Keeps raw SQL injection-free. */
export const SERIES_TABLES = [
  'User',
  'ViewEvent',
  'PointsLedger',
  'SupportTicket',
  'CasinoBet',
  'AdEvent',
  'Video',
  'LoginEvent',
  'Payout',
  'Report'
] as const;
export type SeriesTable = (typeof SERIES_TABLES)[number];

export function tableRef(table: SeriesTable): Prisma.Sql {
  if (!SERIES_TABLES.includes(table)) throw new Error(`series table not allowed: ${table}`);
  return Prisma.raw(`"${table}"`);
}

/**
 * Bucketed counts over `createdAt`, in Cairo local time.
 * `value` defaults to count(*) but can be a sum, e.g. SUM("revenueCents").
 */
export async function series(
  table: SeriesTable,
  from: Date,
  bucket: Bucket,
  opts: { value?: Prisma.Sql; filter?: Prisma.Sql } = {}
): Promise<{ x: string; y: number }[]> {
  const value = opts.value ?? Prisma.sql`count(*)`;
  const filter = opts.filter ? Prisma.sql`AND ${opts.filter}` : Prisma.empty;
  const rows = await prisma.$queryRaw<{ x: string; y: number | bigint }[]>(Prisma.sql`
    SELECT to_char(date_trunc(${bucket}::text, "createdAt" AT TIME ZONE 'Africa/Cairo'), 'YYYY-MM-DD HH24:MI') AS x,
           ${value}::bigint AS y
    FROM ${tableRef(table)}
    WHERE "createdAt" >= ${from} ${filter}
    GROUP BY 1
    ORDER BY 1 ASC
  `);
  return rows.map((r) => ({ x: String(r.x), y: Number(r.y) }));
}

/** Sum helper for Prisma aggregate results that may be null. */
export const sum = (value: number | null | undefined): number => value ?? 0;

/** One status bucket row, with the money column rendered when the query had one. */
export function statusRows(rows: { key: string; count: number; cents?: number }[]): Row[] {
  return rows.map((r) => ({ status: r.key, count: r.count, amount: r.cents === undefined ? null : money(r.cents) }));
}
