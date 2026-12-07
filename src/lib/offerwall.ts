import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from './db';
import { ApiError } from './http';
import { applyEntry } from './wallet';
import type { Prisma } from '@prisma/client';

/**
 * OFFERWALL — partner walls (Wannads, AdGate) that pay the platform when a
 * member completes an offer.
 *
 * Two rules shape everything here:
 *
 *   1. A conversion is only ever credited after the network's own server
 *      postback proves it, never from the browser.
 *   2. Credits land in the OFFER wallet. That balance cannot be withdrawn, is
 *      never transferred and never becomes redeemable points — the earn side
 *      of the platform stays untouched.
 */

export const OFFERWALL_NETWORKS = ['wannads', 'adgate'] as const;
export type OfferwallNetwork = (typeof OFFERWALL_NETWORKS)[number];

export const DEFAULT_CREDITS_PER_UNIT = 100;

export type NetworkConfig = {
  appId: string;
  iframeUrl: string;
  secret: string;
  creditsPerUnit: number;
};

export type OfferwallConfig = {
  enabled: boolean;
  networks: Record<OfferwallNetwork, NetworkConfig>;
};

export function isOfferwallNetwork(value: string): value is OfferwallNetwork {
  return (OFFERWALL_NETWORKS as readonly string[]).includes(value);
}

const key = (network: OfferwallNetwork, field: string) => `offerwall.${network}.${field}`;

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asPositiveNumber(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Reads the whole offerwall configuration out of the settings table. */
export async function getOfferwallConfig(): Promise<OfferwallConfig> {
  const rows = await prisma.setting.findMany({ where: { key: { startsWith: 'offerwall.' } } });
  const map = new Map<string, unknown>(rows.map((r) => [r.key, r.value]));

  const networks = {} as Record<OfferwallNetwork, NetworkConfig>;
  for (const network of OFFERWALL_NETWORKS) {
    networks[network] = {
      appId: asString(map.get(key(network, 'appId'))),
      iframeUrl: asString(map.get(key(network, 'iframeUrl'))),
      secret: asString(map.get(key(network, 'secret'))),
      creditsPerUnit: asPositiveNumber(map.get(key(network, 'creditsPerUnit')), DEFAULT_CREDITS_PER_UNIT)
    };
  }

  const rawEnabled = map.get('offerwall.enabled');
  return { enabled: rawEnabled === true || rawEnabled === 'true', networks };
}

/** The wall a member can actually open, or null while it is still being set up. */
export function activeWall(config: OfferwallConfig): { network: OfferwallNetwork; url: string } | null {
  if (!config.enabled) return null;
  for (const network of OFFERWALL_NETWORKS) {
    const c = config.networks[network];
    if (!c.iframeUrl || !c.appId) continue;
    return { network, url: c.iframeUrl };
  }
  return null;
}

/** Fills the member's id into the configured wall URL template. */
export function wallUrlFor(url: string, userId: string, appId: string): string {
  const withIds = url.replace(/\{userId\}/g, encodeURIComponent(userId)).replace(/\{appId\}/g, encodeURIComponent(appId));
  if (url.includes('{userId}')) return withIds;
  const separator = withIds.includes('?') ? '&' : '?';
  return `${withIds}${separator}userId=${encodeURIComponent(userId)}`;
}

export type PostbackParams = Record<string, string>;

export function pickParam(params: PostbackParams, keys: string[]): string {
  for (const k of keys) {
    const v = params[k];
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return '';
}

const USER_KEYS = ['userId', 'user_id', 'subid', 'sub_id', 'subId', 'external_id', 'externalId', 'uid'];
const TXID_KEYS = ['transaction_id', 'transactionId', 'txid', 'tx_id', 'oid', 'payout_id', 'payoutId', 'id'];
const AMOUNT_KEYS = ['amount', 'reward', 'points', 'virtual_currency', 'currency_amount', 'payout'];
const STATUS_KEYS = ['status', 'type', 'event', 'action'];

function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Everything except the signature itself, sorted, so both sides hash the same string. */
export function canonicalQuery(rawQuery: string): string {
  const pairs = rawQuery
    .split('&')
    .filter(Boolean)
    .map((pair) => {
      const i = pair.indexOf('=');
      const k = i === -1 ? pair : pair.slice(0, i);
      const v = i === -1 ? '' : pair.slice(i + 1);
      return [decodeURIComponent(k), v] as const;
    })
    .filter(([k]) => !['sig', 'signature', 'hash'].includes(k))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return pairs.map(([k, v]) => `${k}=${v}`).join('&');
}

/**
 * Accepts the three postback schemes the big walls use, so a network can be
 * switched on from the admin panel without code changes:
 *
 *   - `sig` = hex HMAC-SHA256 of the sorted query string, keyed with the secret
 *   - `sig` = md5(secret + transaction_id)
 *   - a shared token carried in the postback URL (`key` / `token` / `secret`)
 */
export function verifyPostback(secret: string, params: PostbackParams, rawQuery: string): boolean {
  if (!secret) return false;

  const sig = pickParam(params, ['sig', 'signature', 'hash']).toLowerCase();
  if (sig) {
    const hmac = createHmac('sha256', secret).update(canonicalQuery(rawQuery)).digest('hex');
    if (sameSecret(hmac, sig)) return true;

    const txid = pickParam(params, TXID_KEYS);
    if (txid) {
      const md5 = createHash('md5').update(`${secret}${txid}`).digest('hex');
      if (sameSecret(md5, sig)) return true;
    }
  }

  const token = pickParam(params, ['key', 'token', 'secret']);
  if (token && sameSecret(token, secret)) return true;

  return false;
}

/** True when the network is telling us the conversion was taken back. */
export function isReversal(params: PostbackParams): boolean {
  const status = pickParam(params, STATUS_KEYS).toLowerCase();
  return ['0', 'reversal', 'reversed', 'chargeback', 'refund', 'refunded', 'declined'].includes(status);
}

/** Credits for an amount in the network's own currency units. */
export function creditsFor(units: number, creditsPerUnit: number): number {
  if (!Number.isFinite(units) || units <= 0) return 0;
  return Math.max(1, Math.round((units * creditsPerUnit) / 100));
}

export type ConversionInput = {
  network: OfferwallNetwork;
  transactionId: string;
  userId: string;
  amount: number;
  raw: PostbackParams;
  ipHash?: string;
};

export type ConversionResult = {
  status: 'credited' | 'duplicate' | 'reversed' | 'reversal-duplicate';
  credits: number;
  balance?: number;
};

/** Credits one conversion, once. A repeat postback is answered, never repaid. */
export async function creditConversion(input: ConversionInput, creditsPerUnit: number): Promise<ConversionResult> {
  const units = Math.max(0, Math.round(input.amount * 100));
  const credits = creditsFor(units, creditsPerUnit);
  if (credits <= 0) throw new ApiError(422, 'قيمة التحويل غير صالحة', 'BAD_AMOUNT');

  try {
    await prisma.offerwallConversion.create({
      data: {
        network: input.network,
        transactionId: input.transactionId,
        userId: input.userId,
        units,
        credits,
        raw: input.raw,
        ipHash: input.ipHash ?? null
      }
    });
  } catch {
    // The unique (network, transactionId) row already exists: the network is
    // repeating itself. Answer success without paying twice.
    const existing = await prisma.offerwallConversion.findUnique({
      where: { network_transactionId: { network: input.network, transactionId: input.transactionId } },
      select: { credits: true, status: true }
    });
    if (!existing) throw new ApiError(500, 'تعذّر تسجيل التحويل', 'CONVERSION_FAILED');
    return { status: 'duplicate', credits: existing.credits };
  }

  const applied = await applyEntry({
    userId: input.userId,
    kind: 'OFFER',
    delta: credits,
    reason: 'OFFERWALL_CREDIT',
    refType: 'offerwall',
    refId: `${input.network}:${input.transactionId}`,
    // The network transaction id is the natural key: one credit per conversion.
    idempotencyKey: `offerwall:${input.network}:${input.transactionId}`,
    note: input.network
  });

  return { status: 'credited', credits, balance: applied.balance };
}

/**
 * Takes a conversion back. The debit never goes below zero: if the member
 * already spent part of the credit, the reversal removes what is left and the
 * conversion is marked reversed either way, so the books stay honest.
 */
export async function reverseConversion(
  network: OfferwallNetwork,
  transactionId: string
): Promise<ConversionResult> {
  const row = await prisma.offerwallConversion.findUnique({
    where: { network_transactionId: { network, transactionId } },
    select: { id: true, userId: true, credits: true, status: true }
  });
  if (!row) throw new ApiError(404, 'التحويل غير موجود', 'CONVERSION_NOT_FOUND');
  if (row.status === 'REVERSED') return { status: 'reversal-duplicate', credits: row.credits };

  const account = await prisma.walletAccount.findUnique({
    where: { userId_kind: { userId: row.userId, kind: 'OFFER' } },
    select: { balance: true }
  });
  const balance = account?.balance ?? 0;
  const take = Math.min(balance, row.credits);

  if (take > 0) {
    await applyEntry({
      userId: row.userId,
      kind: 'OFFER',
      delta: -take,
      reason: 'OFFERWALL_REVERSAL',
      refType: 'offerwall',
      refId: `${network}:${transactionId}:reversal`,
      idempotencyKey: `offerwall-reversal:${network}:${transactionId}`,
      note: take < row.credits ? 'reversal clamped to available balance' : network
    });
  }

  await prisma.offerwallConversion.update({
    where: { id: row.id },
    data: { status: 'REVERSED', reversedAt: new Date(), note: take < row.credits ? 'partially spent before reversal' : null }
  });

  return { status: 'reversed', credits: row.credits, balance: balance - take };
}

/* ------------------------------------------------------------------ *
 * Spending offer credits
 * ------------------------------------------------------------------ */

export const DEFAULT_VIP_MONTH_CREDITS = 5000;
export const DEFAULT_CREDITS_PER_EGP = 100;
export const DEFAULT_STORE_DISCOUNT_MAX_PERCENT = 50;

export type OfferSpendSettings = {
  vipMonthCredits: number;
  creditsPerEgp: number;
  storeDiscountMaxPercent: number;
};

export async function getOfferSpendSettings(): Promise<OfferSpendSettings> {
  const rows = await prisma.setting.findMany({
    where: { key: { in: ['offerwall.vipMonthCredits', 'offerwall.creditsPerEgp', 'offerwall.storeDiscountMaxPercent'] } }
  });
  const map = new Map<string, unknown>(rows.map((r) => [r.key, r.value]));
  return {
    vipMonthCredits: Math.round(asPositiveNumber(map.get('offerwall.vipMonthCredits'), DEFAULT_VIP_MONTH_CREDITS)),
    creditsPerEgp: asPositiveNumber(map.get('offerwall.creditsPerEgp'), DEFAULT_CREDITS_PER_EGP),
    storeDiscountMaxPercent: Math.min(
      100,
      asPositiveNumber(map.get('offerwall.storeDiscountMaxPercent'), DEFAULT_STORE_DISCOUNT_MAX_PERCENT)
    )
  };
}

export type DebitInput = {
  userId: string;
  credits: number;
  kind: 'VIP_MONTH' | 'STORE_DISCOUNT';
  orderId?: string;
  note?: string;
};

export async function debitOfferCreditsTx(tx: Prisma.TransactionClient, input: DebitInput) {
  const { userId, credits, kind, orderId, note } = input;
  if (!Number.isInteger(credits) || credits <= 0) {
    throw new ApiError(422, 'عدد النقاط غير صالح', 'BAD_CREDITS');
  }

  const account = await tx.walletAccount.upsert({
    where: { userId_kind: { userId, kind: 'OFFER' } },
    create: { userId, kind: 'OFFER', balance: 0 },
    update: {}
  });
  if (account.balance < credits) {
    throw new ApiError(422, 'رصيد العروض مش كافي', 'INSUFFICIENT_OFFER_CREDITS');
  }

  const updated = await tx.walletAccount.update({
    where: { id: account.id },
    data: { balance: { decrement: credits } },
    select: { balance: true }
  });

  const applied = kind === 'STORE_DISCOUNT';
  const redemption = await tx.offerwallRedemption.create({
    data: {
      userId,
      kind,
      credits,
      orderId: orderId ?? null,
      note: note ?? null,
      status: applied ? 'APPLIED' : 'PENDING',
      appliedAt: applied ? new Date() : null
    }
  });

  await tx.walletEntry.create({
    data: {
      accountId: account.id,
      kind: 'OFFER',
      delta: -credits,
      balanceAfter: updated.balance,
      reason: applied ? 'OFFERWALL_STORE_DISCOUNT' : 'OFFERWALL_VIP',
      refType: 'offerwall-redemption',
      refId: redemption.id,
      idempotencyKey: `redemption:${redemption.id}`
    }
  });

  return { redemption, balance: updated.balance };
}

export async function redeemVipMonth(userId: string) {
  const settings = await getOfferSpendSettings();
  const pending = await prisma.offerwallRedemption.findFirst({
    where: { userId, kind: 'VIP_MONTH', status: 'PENDING' },
    select: { id: true }
  });
  if (pending) throw new ApiError(409, 'عندك طلب شهر VIP مستني الموافقة', 'VIP_REDEMPTION_PENDING');

  const result = await prisma.$transaction((tx) =>
    debitOfferCreditsTx(tx, { userId, credits: settings.vipMonthCredits, kind: 'VIP_MONTH' })
  );
  return { credits: settings.vipMonthCredits, ...result };
}

export async function settleRedemption(id: string, action: 'APPLIED' | 'CANCELED', actorId: string) {
  const row = await prisma.offerwallRedemption.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, 'الطلب مش موجود', 'REDEMPTION_NOT_FOUND');
  if (row.status !== 'PENDING') throw new ApiError(409, 'الطلب اتحسم بالفعل', 'REDEMPTION_SETTLED');

  if (action === 'APPLIED') {
    return prisma.offerwallRedemption.update({
      where: { id },
      data: { status: 'APPLIED', appliedAt: new Date(), appliedBy: actorId }
    });
  }

  return prisma.$transaction(async (tx) => {
    const account = await tx.walletAccount.upsert({
      where: { userId_kind: { userId: row.userId, kind: 'OFFER' } },
      create: { userId: row.userId, kind: 'OFFER', balance: 0 },
      update: {}
    });
    const updated = await tx.walletAccount.update({
      where: { id: account.id },
      data: { balance: { increment: row.credits } },
      select: { balance: true }
    });
    await tx.walletEntry.create({
      data: {
        accountId: account.id,
        kind: 'OFFER',
        delta: row.credits,
        balanceAfter: updated.balance,
        reason: 'OFFERWALL_REFUND',
        refType: 'offerwall-redemption',
        refId: row.id,
        idempotencyKey: `redemption-refund:${row.id}`
      }
    });
    return tx.offerwallRedemption.update({
      where: { id },
      data: { status: 'CANCELED', appliedAt: new Date(), appliedBy: actorId }
    });
  });
}

/** One member's recent conversions, so the wall can show a status per task. */
export async function myOfferConversions(userId: string, limit = 25) {
  const rows = await prisma.offerwallConversion.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { id: true, network: true, credits: true, status: true, note: true, createdAt: true, reversedAt: true }
  });
  return rows.map((r) => ({
    id: r.id,
    network: r.network,
    credits: r.credits,
    status: r.status,
    note: r.note,
    createdAt: r.createdAt,
    reversedAt: r.reversedAt
  }));
}

/** Totals for the wall header: credited, reversed and what is spendable. */
export function offerTotals(rows: { credits: number; status: string }[]) {
  let credited = 0;
  let reversed = 0;
  for (const r of rows) {
    if (r.status === 'CREDITED') credited += r.credits;
    else reversed += r.credits;
  }
  return { credited, reversed, count: rows.length };
}
