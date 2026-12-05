import { prisma } from './db';

export type PlatformSettings = {
  maintenanceMode: boolean;
  registrationOpen: boolean;
  adsEnabled: boolean;
  gamesEnabled: boolean;
  /**
   * Points-based betting games ("casino"). Off by default: Google AdSense
   * prohibits gambling content, so the lobby stays hidden until an admin
   * explicitly turns it back on.
   */
  casinoEnabled: boolean;
  uploadsEnabled: boolean;
  payoutsEnabled: boolean;
  minPayoutCents: number;
  /** Rolling 24h withdrawal ceiling per member, in cents. 0 disables the cap. */
  dailyWithdrawCapCents: number;
  revenueSharePercent: number;
  supportEmail: string;
  // Where buyers actually send money for a paid membership.
  vodafoneCashNumber: string;
  instapayHandle: string;
  bankDetails: string;
  paypalEmail: string;
};

export const DEFAULT_SETTINGS: PlatformSettings = {
  maintenanceMode: false,
  registrationOpen: true,
  adsEnabled: true,
  gamesEnabled: true,
  casinoEnabled: true,
  uploadsEnabled: true,
  payoutsEnabled: true,
  minPayoutCents: 5000,
  dailyWithdrawCapCents: 50000,
  revenueSharePercent: 55,
  supportEmail: 'support@fortress.example',
  vodafoneCashNumber: '',
  instapayHandle: '',
  bankDetails: '',
  paypalEmail: ''
};

export async function getSettings(): Promise<PlatformSettings> {
  const rows = await prisma.setting.findMany();
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in merged) merged[row.key] = row.value;
  }
  const settings = merged as PlatformSettings;
  // Manual payouts (Vodafone Cash / InstaPay / bank transfer) are the default:
  // the admin approves each request and transfers by hand. Set
  // PAYOUTS_ENABLED=false to hard-disable withdrawals at any time.
  if (process.env.PAYOUTS_ENABLED === 'false') settings.payoutsEnabled = false;
  return settings;
}

export async function setSetting(key: keyof PlatformSettings, value: unknown, updatedBy?: string) {
  return prisma.setting.upsert({
    where: { key },
    create: { key, value: value as never, updatedBy },
    update: { value: value as never, updatedBy }
  });
}
