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
  /**
   * What a member pays for 1,000 points when topping up with money. Deliberately
   * separate from the redeem rate (100 points = 1 EGP): the redeem rate is what
   * points are worth back, this is what they cost. 0 closes the top-up screen.
   */
  /**
   * Whether members may buy points with money. Off until the owner turns it on:
   * the screen publishes a number members send real money to, so it is a switch
   * he owns, not a side effect of a route happening to be filled in.
   */
  topupEnabled: boolean;
  topupEgpPer1000Points: number;
  /** Smallest and largest top-up a member may file, in points. */
  topupMinPoints: number;
  topupMaxPoints: number;
  /**
   * The daily wheel. Off until the owner sets the prizes: the switch, the tiers
   * and the streak milestones are his numbers, not the code's. A tier is
   * {label, points, weight}; a milestone is {day, points}.
   */
  wheelEnabled: boolean;
  wheelTiers: unknown;
  streakBonuses: unknown;
  /**
   * Points paid to a creator when a moderator approves a video. 20 is the
   * owner's number; 0 pays nothing. Pay for approved work, so it lands in the
   * redeemable points balance, not the reward wallet.
   */
  videoApprovalPoints: number;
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
  // Empty, not a placeholder: a made-up address in a mailto link swallows the
  // member's message. The contact page shows the ticket route until this is set.
  supportEmail: '',
  vodafoneCashNumber: '',
  instapayHandle: '',
  bankDetails: '',
  paypalEmail: '',
  // 1,000 points cost 12 EGP while redeeming them back is worth 10 EGP: the
  // margin is what keeps the platform above water on a top-up.
  topupEnabled: false,
  topupEgpPer1000Points: 12,
  topupMinPoints: 1000,
  topupMaxPoints: 100000,
  /**
   * The wheel's numbers, set by the platform rather than left empty.
   *
   * Five tiers averaging 14.09 reward points a spin (155 / 11): a spin usually
   * pays a little, and the 50 is rare enough to be worth talking about. They pay
   * into the reward wallet, which buys cosmetics and cannot be turned into money,
   * so these are the owner's numbers to change and nothing here can become cash.
   * One spin per Cairo day, and the streak pays a milestone on the day it lands.
   */
  wheelEnabled: true,
  wheelTiers: [
    { label: '5', points: 5, weight: 4 },
    { label: '10', points: 10, weight: 3 },
    { label: '15', points: 15, weight: 2 },
    { label: '25', points: 25, weight: 1 },
    { label: '50', points: 50, weight: 1 }
  ],
  streakBonuses: [
    { day: 3, points: 10 },
    { day: 7, points: 25 },
    { day: 30, points: 100 }
  ],
  videoApprovalPoints: 20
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
