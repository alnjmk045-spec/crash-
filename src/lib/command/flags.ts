/**
 * Runtime feature flags for the COMMAND CENTER.
 *
 * Three kinds of flag exist in FORTRESS and the console shows all three
 * honestly, because they are not interchangeable:
 *
 *   1. Compile-time flags (src/lib/feature-flags.ts): LEADERBOARD_ENABLED and
 *      SPORTS_ENABLED come from NEXT_PUBLIC_* env vars and need a redeploy.
 *      The console lists them read-only.
 *   2. Platform settings (Setting table): ads/games/casino/uploads/
 *      registration/payouts toggles. These are already enforced by the
 *      platform and are edited from /admin/settings; the console edits the
 *      same rows, with an audit entry.
 *   3. Database flags (FeatureFlag table, below): read at request time, no
 *      redeploy. Each one has a real consumer listed in `consumer`.
 */
import { prisma } from '@/lib/db';

export type FlagDef = {
  key: string;
  label: string;
  description: string;
  defaultEnabled: boolean;
  /** Where the flag is actually read. */
  consumer: string;
};

export const FLAG_DEFS: FlagDef[] = [
  {
    key: 'command.sse',
    label: 'البث المباشر للقيادة (SSE)',
    description: 'شاشات القيادة تتحدّث من نفسها كل 5 ثواني. لو اتقفلت، الشاشات بترجع للتحميل اليدوي.',
    defaultEnabled: true,
    consumer: '/api/admin/command/stream'
  },
  {
    key: 'command.export',
    label: 'تصدير تقارير القيادة',
    description: 'تصدير CSV وطباعة PDF من شاشات القيادة.',
    defaultEnabled: true,
    consumer: '/api/admin/command/export'
  },
  {
    key: 'command.fraud_scan',
    label: 'فحص الاحتيال',
    description: 'تشغيل استعلامات كشف الاحتيال في مركز الاحتيال.',
    defaultEnabled: true,
    consumer: '/api/admin/consoles/fraud'
  }
];

const TTL_MS = 15_000;
let cache: { at: number; values: Map<string, boolean> } | null = null;

function defaults(): Map<string, boolean> {
  return new Map(FLAG_DEFS.map((f) => [f.key, f.defaultEnabled]));
}

async function load(): Promise<Map<string, boolean>> {
  const values = defaults();
  try {
    const rows = await prisma.featureFlag.findMany();
    for (const row of rows) {
      if (values.has(row.key)) values.set(row.key, row.enabled);
    }
  } catch {
    // A missing table (first deploy before the migration lands) must not take
    // the console down: fall back to compiled defaults.
  }
  return values;
}

export async function flagValues(): Promise<Map<string, boolean>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.values;
  const values = await load();
  cache = { at: Date.now(), values };
  return values;
}

export async function isFlagEnabled(key: string): Promise<boolean> {
  const values = await flagValues();
  return values.get(key) ?? FLAG_DEFS.find((f) => f.key === key)?.defaultEnabled ?? false;
}

export function invalidateFlags() {
  cache = null;
}

/** Every DB flag with its effective value and where it is consumed. */
export async function listFlags() {
  const values = await flagValues();
  return FLAG_DEFS.map((f) => ({
    ...f,
    enabled: values.get(f.key) ?? f.defaultEnabled
  }));
}
