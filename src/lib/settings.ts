import { prisma } from './db';

export type PlatformSettings = {
  maintenanceMode: boolean;
  registrationOpen: boolean;
  adsEnabled: boolean;
  gamesEnabled: boolean;
  uploadsEnabled: boolean;
  payoutsEnabled: boolean;
  minPayoutCents: number;
  revenueSharePercent: number;
  supportEmail: string;
};

export const DEFAULT_SETTINGS: PlatformSettings = {
  maintenanceMode: false,
  registrationOpen: true,
  adsEnabled: true,
  gamesEnabled: true,
  uploadsEnabled: true,
  payoutsEnabled: false,
  minPayoutCents: 5000,
  revenueSharePercent: 55,
  supportEmail: 'support@fortress.example'
};

export async function getSettings(): Promise<PlatformSettings> {
  const rows = await prisma.setting.findMany();
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in merged) merged[row.key] = row.value;
  }
  const settings = merged as PlatformSettings;
  // Env flag can only *disable*, never enable, payouts.
  if (process.env.PAYOUTS_ENABLED !== 'true') settings.payoutsEnabled = false;
  return settings;
}

export async function setSetting(key: keyof PlatformSettings, value: unknown, updatedBy?: string) {
  return prisma.setting.upsert({
    where: { key },
    create: { key, value: value as never, updatedBy },
    update: { value: value as never, updatedBy }
  });
}
