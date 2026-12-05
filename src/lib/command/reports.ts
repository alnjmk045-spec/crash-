/**
 * Report builder datasets.
 *
 * Every dataset is a fixed table + fixed columns. The client picks a dataset, a
 * time window and one dimension; the SQL is assembled here from whitelisted
 * identifiers only, so a request can never inject SQL.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import type { Range } from './range';

export type DimensionKey = 'hour' | 'day' | 'status' | 'country' | 'reason' | 'type';

export type DatasetDef = {
  key: string;
  ar: string;
  table: string;
  timeColumn: string;
  /** Numeric value to sum; null means plain row count. */
  valueSql: string | null;
  valueLabel: string;
  dimensions: DimensionKey[];
  /** Column used for the status dimension, when the table has one. */
  statusColumn?: string;
  countryColumn?: string;
  reasonColumn?: string;
  typeColumn?: string;
};

export const DATASETS: DatasetDef[] = [
  { key: 'users', ar: 'المستخدمون', table: 'User', timeColumn: 'createdAt', valueSql: null, valueLabel: 'حسابات', dimensions: ['hour', 'day', 'country'], countryColumn: 'country' },
  { key: 'points', ar: 'حركات النقاط', table: 'PointsLedger', timeColumn: 'createdAt', valueSql: 'SUM("amount")', valueLabel: 'صافي النقاط', dimensions: ['hour', 'day', 'reason'], reasonColumn: 'reason' },
  { key: 'views', ar: 'المشاهدات', table: 'ViewEvent', timeColumn: 'createdAt', valueSql: null, valueLabel: 'مشاهدات', dimensions: ['hour', 'day'] },
  { key: 'tickets', ar: 'تذاكر الدعم', table: 'SupportTicket', timeColumn: 'createdAt', valueSql: null, valueLabel: 'تذاكر', dimensions: ['hour', 'day', 'status'], statusColumn: 'status' },
  { key: 'payouts', ar: 'طلبات السحب', table: 'Payout', timeColumn: 'requestedAt', valueSql: 'SUM("amountCents")', valueLabel: 'سنت', dimensions: ['hour', 'day', 'status'], statusColumn: 'status' },
  { key: 'bets', ar: 'رهانات الكازينو', table: 'CasinoBet', timeColumn: 'createdAt', valueSql: 'SUM("betPoints")', valueLabel: 'نقاط', dimensions: ['hour', 'day'] },
  { key: 'ads', ar: 'أحداث الإعلانات', table: 'AdEvent', timeColumn: 'createdAt', valueSql: 'SUM("revenueCents")', valueLabel: 'سنت', dimensions: ['hour', 'day', 'type'], typeColumn: 'type' },
  { key: 'logins', ar: 'عمليات الدخول', table: 'LoginEvent', timeColumn: 'createdAt', valueSql: null, valueLabel: 'دخول', dimensions: ['hour', 'day', 'country'], countryColumn: 'country' },
  { key: 'videos', ar: 'الفيديوهات', table: 'Video', timeColumn: 'createdAt', valueSql: null, valueLabel: 'فيديوهات', dimensions: ['hour', 'day', 'status'], statusColumn: 'status' }
];

export function datasetByKey(key: string | null | undefined): DatasetDef | undefined {
  return DATASETS.find((d) => d.key === key);
}

const DIMENSION_LABEL: Record<DimensionKey, string> = {
  hour: 'الساعة',
  day: 'اليوم',
  status: 'الحالة',
  country: 'الدولة',
  reason: 'السبب',
  type: 'النوع'
};

export function dimensionLabel(dim: DimensionKey): string {
  return DIMENSION_LABEL[dim];
}

export type ReportResult = {
  dataset: string;
  dimension: DimensionKey;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | null>[];
};

export async function runReport(datasetKey: string, range: Range, dimension: DimensionKey): Promise<ReportResult> {
  const ds = datasetByKey(datasetKey);
  if (!ds) throw new Error('DATASET_NOT_FOUND');
  if (!ds.dimensions.includes(dimension)) throw new Error('DIMENSION_NOT_ALLOWED');

  const valueExpr = ds.valueSql ? Prisma.sql`(${Prisma.raw(ds.valueSql)})::bigint` : Prisma.sql`count(*)::bigint`;
  const table = Prisma.raw(`"${ds.table}"`);
  const time = Prisma.raw(`"${ds.timeColumn}"`);
  const bucket = range.bucket === 'day' ? 'day' : 'hour';

  let dimExpr: Prisma.Sql;
  let dimLabel = dimensionLabel(dimension);
  if (dimension === 'hour' || dimension === 'day') {
    dimExpr = Prisma.sql`to_char(date_trunc(${bucket}::text, ${time} AT TIME ZONE 'Africa/Cairo'), 'YYYY-MM-DD HH24:MI')`;
  } else if (dimension === 'status' && ds.statusColumn) {
    dimExpr = Prisma.sql`${Prisma.raw(`"${ds.statusColumn}"`)}::text`;
  } else if (dimension === 'country' && ds.countryColumn) {
    dimExpr = Prisma.sql`COALESCE(${Prisma.raw(`"${ds.countryColumn}"`)}, 'غير معروف')`;
  } else if (dimension === 'reason' && ds.reasonColumn) {
    dimExpr = Prisma.sql`${Prisma.raw(`"${ds.reasonColumn}"`)}::text`;
  } else if (dimension === 'type' && ds.typeColumn) {
    dimExpr = Prisma.sql`${Prisma.raw(`"${ds.typeColumn}"`)}::text`;
  } else {
    throw new Error('DIMENSION_NOT_ALLOWED');
  }
  if (dimension === 'hour' || dimension === 'day') dimLabel = dimensionLabel(dimension);

  const rows = await prisma.$queryRaw<{ dim: string; count: number | bigint; value: number | bigint }[]>(Prisma.sql`
    SELECT ${dimExpr} AS dim,
           count(*)::bigint AS count,
           ${valueExpr} AS value
    FROM ${table}
    WHERE ${time} >= ${range.from}
    GROUP BY 1
    ORDER BY 1 ASC
    LIMIT 400
  `);

  return {
    dataset: ds.key,
    dimension,
    columns: [
      { key: 'dim', label: dimLabel },
      { key: 'count', label: 'عدد السجلات' },
      { key: 'value', label: ds.valueLabel }
    ],
    rows: rows.map((r) => ({ dim: String(r.dim), count: Number(r.count), value: Number(r.value) }))
  };
}

/** CSV rows for a report result, ready for the shared CSV writer. */
export function reportCsvRows(result: ReportResult): Record<string, unknown>[] {
  return result.rows.map((r) => ({ dim: r.dim, count: r.count, value: r.value }));
}
