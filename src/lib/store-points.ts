import { Prisma, type MembershipTier, type StoreItem, type StoreItemKind } from '@prisma/client';
import { prisma } from './db';
import { ApiError } from './http';
import { frameByCode } from './frames';
import { titleByCode } from './titles';
import { discountPoints, getEntitlements, meetsTier, memberPrice, TIER_RANK, type Entitlements } from './entitlements';

/**
 * The points store.
 *
 * Members buy cosmetics (frames, avatars) and short VIP passes with points.
 * Points only: there is no EGP price, no gateway and no path from here to
 * wallet.ts, deposits, withdrawals or payouts. A purchase is one transaction:
 * the balance moves, the ledger row is written, the inventory row is created
 * and a VIP pass extends the membership, or none of it happens.
 */

export type CatalogItem = {
  id: string;
  code: string;
  kind: StoreItemKind;
  nameAr: string;
  description: string | null;
  pricePoints: number;
  minTier: MembershipTier | null;
  vipDays: number;
  vipTier: MembershipTier | null;
  emoji: string | null;
  gradient: string | null;
  /** Units ever offered for a rare item; null means unlimited. */
  stock: number | null;
  soldCount: number;
  /** Units left, or null when the item is not limited. */
  remaining: number | null;
};

export type InventoryItem = CatalogItem & {
  pricePaid: number;
  acquiredAt: Date;
  equipped: boolean;
};

/**
 * What the reward balance may buy: cosmetics only.
 *
 * A VIP pass changes what a member earns, so it is not a cosmetic and stays
 * out. The wheel pays random prizes into REWARD, and REWARD is only allowed to
 * turn into things a member wears or shows, never into anything that behaves
 * like money.
 */
export const REWARD_SPENDABLE_KINDS = ['FRAME', 'BADGE', 'AVATAR', 'TITLE'] as const;

export function rewardMayBuy(kind: StoreItemKind): boolean {
  return (REWARD_SPENDABLE_KINDS as readonly string[]).includes(kind);
}

/** The member's reward balance. Wheel prizes land here, never in pointsBalance. */
export async function rewardBalanceOf(userId: string): Promise<number> {
  const account = await prisma.walletAccount.findUnique({
    where: { userId_kind: { userId, kind: 'REWARD' } },
    select: { balance: true }
  });
  return account?.balance ?? 0;
}

export type BuyVerdict =
  | { ok: true; price: number }
  | { ok: false; status: number; code: string; message: string };

/**
 * Pure purchase rules. Kept out of the database path so the whole matrix
 * (tier, balance, already owned, price after discount) is testable.
 */
export function canBuyItem(input: {
  item: { pricePoints: number; minTier: MembershipTier | null; kind: StoreItemKind; stock?: number | null; soldCount?: number };
  entitlements: Pick<Entitlements, 'tier' | 'storeDiscountPct'>;
  owned: boolean;
  balance: number;
}): BuyVerdict {
  const { item, entitlements, owned, balance } = input;
  if (owned) {
    return { ok: false, status: 409, code: 'ALREADY_OWNED', message: 'العنصر ده عندك بالفعل.' };
  }
  const stock = item.stock ?? null;
  const sold = item.soldCount ?? 0;
  if (stock !== null && sold >= stock) {
    return { ok: false, status: 409, code: 'SOLD_OUT', message: 'الإصدار المحدود ده خلص.' };
  }
  if (!meetsTier(entitlements.tier, item.minTier)) {
    return {
      ok: false,
      status: 403,
      code: 'TIER_REQUIRED',
      message: `العنصر ده متاح من باقة ${item.minTier} وطالع.`
    };
  }
  const price = memberPrice(item.pricePoints, entitlements.storeDiscountPct);
  if (balance < price) {
    return {
      ok: false,
      status: 400,
      code: 'INSUFFICIENT_POINTS',
      message: `محتاج ${price.toLocaleString('en-US')} نقطة والمتاح عندك ${balance.toLocaleString('en-US')}.`
    };
  }
  return { ok: true, price };
}

export function avatarPathFor(code: string): string {
  return `/avatars/${code}.svg`;
}

function toCatalog(item: StoreItem): CatalogItem {
  return {
    id: item.id,
    code: item.code,
    kind: item.kind,
    nameAr: item.nameAr,
    description: item.description,
    pricePoints: item.pricePoints,
    minTier: item.minTier,
    vipDays: item.vipDays,
    vipTier: item.vipTier,
    emoji: item.emoji,
    gradient: item.gradient,
    stock: item.stock,
    soldCount: item.soldCount,
    remaining: item.stock === null ? null : Math.max(0, item.stock - item.soldCount)
  };
}

/** The public catalog, with the member's own price when they are signed in. */
export async function catalogFor(userId: string | null) {
  const [items, entitlements, ownedIds] = await Promise.all([
    prisma.storeItem.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    userId ? getEntitlements(userId) : Promise.resolve(null),
    userId
      ? prisma.userItem.findMany({ where: { userId }, select: { itemId: true } }).then((rows) => new Set(rows.map((r) => r.itemId)))
      : Promise.resolve(new Set<string>())
  ]);

  const discountPct = entitlements?.storeDiscountPct ?? 0;
  return items.map((item) => {
    const price = memberPrice(item.pricePoints, discountPct);
    return {
      ...toCatalog(item),
      price,
      discountPoints: discountPoints(item.pricePoints, discountPct),
      owned: ownedIds.has(item.id),
      soldOut: item.stock !== null && item.soldCount >= item.stock,
      tierLocked: entitlements ? !meetsTier(entitlements.tier, item.minTier) : Boolean(item.minTier)
    };
  });
}

/** Everything a member owns, with what is currently equipped. */
export async function myInventory(userId: string): Promise<InventoryItem[]> {
  const [rows, user] = await Promise.all([
    prisma.userItem.findMany({
      where: { userId },
      orderBy: { acquiredAt: 'desc' },
      include: { item: true }
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { equippedFrame: true, profile: { select: { avatarUrl: true } } }
    })
  ]);

  return rows.map((row) => {
    const catalog = toCatalog(row.item);
    const equipped =
      row.item.kind === 'FRAME'
        ? user?.equippedFrame === row.item.code
        : row.item.kind === 'AVATAR'
          ? user?.profile?.avatarUrl === avatarPathFor(row.item.code)
          : false;
    return { ...catalog, pricePaid: row.pricePaid, acquiredAt: row.acquiredAt, equipped };
  });
}

/** Grants or extends a VIP pass inside the caller's transaction. Never downgrades. */
async function grantVipTx(
  tx: Prisma.TransactionClient,
  input: { userId: string; tier: MembershipTier; days: number; priceCents?: number }
) {
  const now = new Date();
  const existing = await tx.subscription.findFirst({
    where: { userId: input.userId, status: 'ACTIVE', endsAt: { gt: now } },
    orderBy: { endsAt: 'desc' }
  });
  const base = existing ? existing.endsAt : now;
  const endsAt = new Date(base.getTime() + Math.max(1, input.days) * 24 * 60 * 60 * 1000);
  const tier = existing && TIER_RANK[existing.tier] > TIER_RANK[input.tier] ? existing.tier : input.tier;

  if (existing) {
    const row = await tx.subscription.update({
      where: { id: existing.id },
      data: { tier, endsAt, status: 'ACTIVE', priceCents: input.priceCents ?? existing.priceCents }
    });
    return row.endsAt;
  }
  const row = await tx.subscription.create({
    data: { userId: input.userId, tier, endsAt, status: 'ACTIVE', priceCents: input.priceCents ?? 0, currency: 'EGP' }
  });
  return row.endsAt;
}

export type PurchaseResult = {
  item: CatalogItem;
  price: number;
  balance: number;
  vipEndsAt: Date | null;
};

/**
 * Buys one item for points. Idempotent at the database level: the ledger key
 * and the (userId, itemId) pair both make a second charge impossible.
 */
export async function buyItem(
  userId: string,
  code: string,
  opts: { fromReward?: boolean } = {}
): Promise<PurchaseResult> {
  const item = await prisma.storeItem.findUnique({ where: { code } });
  if (!item || !item.active) throw new ApiError(404, 'العنصر مش موجود.', 'ITEM_NOT_FOUND');

  // The reward balance pays for cosmetics and nothing else: no VIP pass, no
  // anything that changes what a member earns.
  if (opts.fromReward && !rewardMayBuy(item.kind)) {
    throw new ApiError(403, 'رصيد المكافآت بيتصرف في المتجر بس.', 'REWARD_NOT_ALLOWED');
  }

  const [entitlements, user, owned, rewardAccount] = await Promise.all([
    getEntitlements(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } }),
    prisma.userItem.findUnique({ where: { userId_itemId: { userId, itemId: item.id } }, select: { id: true } }),
    opts.fromReward
      ? prisma.walletAccount.findUnique({ where: { userId_kind: { userId, kind: 'REWARD' } }, select: { balance: true } })
      : Promise.resolve(null)
  ]);
  if (!user) throw new ApiError(401, 'لازم تسجّل دخول.', 'UNAUTHORIZED');

  const verdict = canBuyItem({
    item,
    entitlements,
    owned: Boolean(owned),
    balance: opts.fromReward ? rewardAccount?.balance ?? 0 : user.pointsBalance
  });
  if (!verdict.ok) throw new ApiError(verdict.status, verdict.message, verdict.code);

  const price = verdict.price;

  try {
    return await prisma.$transaction(async (tx) => {
      if (opts.fromReward) {
        // Debit the reward ledger only. The redeemable points balance is not
        // touched by a reward purchase, in either direction.
        const debited = await tx.walletAccount.updateMany({
          where: { userId, kind: 'REWARD', balance: { gte: price } },
          data: { balance: { decrement: price } }
        });
        if (debited.count === 0) throw new ApiError(400, 'رصيد المكافآت مش كافي.', 'INSUFFICIENT_REWARD');
        const rewardAfter = await tx.walletAccount.findUnique({
          where: { userId_kind: { userId, kind: 'REWARD' } },
          select: { balance: true }
        });
        await tx.walletEntry.create({
          data: {
            accountId: (await tx.walletAccount.findUniqueOrThrow({
              where: { userId_kind: { userId, kind: 'REWARD' } },
              select: { id: true }
            })).id,
            kind: 'REWARD',
            delta: -price,
            balanceAfter: rewardAfter?.balance ?? 0,
            reason: 'STORE_PURCHASE',
            refType: 'store_item',
            refId: item.id,
            idempotencyKey: `store-reward:${userId}:${item.id}`,
            note: item.nameAr
          }
        });
        await tx.userItem.create({ data: { userId, itemId: item.id, pricePaid: price, source: 'REWARD' } });
        return {
          item: toCatalog(item),
          price,
          balance: rewardAfter?.balance ?? 0,
          vipEndsAt: null
        };
      }

      const debited = await tx.user.updateMany({
        where: { id: userId, pointsBalance: { gte: price } },
        data: { pointsBalance: { decrement: price } }
      });
      if (debited.count === 0) throw new ApiError(400, 'النقاط مش كافية.', 'INSUFFICIENT_POINTS');

      // Rare items: claim one unit inside the same transaction. The where clause
      // is the guard, so two buyers racing for the last unit cannot both win.
      if (item.stock !== null) {
        const claimed = await tx.storeItem.updateMany({
          where: { id: item.id, soldCount: { lt: item.stock } },
          data: { soldCount: { increment: 1 } }
        });
        if (claimed.count === 0) throw new ApiError(409, 'الإصدار المحدود ده خلص.', 'SOLD_OUT');
      }

      const after = await tx.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } });
      const balanceAfter = after?.pointsBalance ?? 0;

      await tx.pointsLedger.create({
        data: {
          userId,
          amount: -price,
          reason: 'STORE_PURCHASE',
          refType: 'store_item',
          refId: item.id,
          note: item.nameAr,
          idempotencyKey: `store:${userId}:${item.id}`,
          balanceAfter
        }
      });

      await tx.userItem.create({ data: { userId, itemId: item.id, pricePaid: price, source: 'POINTS' } });

      let vipEndsAt: Date | null = null;
      if (item.kind === 'VIP' && item.vipDays > 0 && item.vipTier) {
        vipEndsAt = await grantVipTx(tx, { userId, tier: item.vipTier, days: item.vipDays, priceCents: 0 });
      }

      return { item: toCatalog(item), price, balance: balanceAfter, vipEndsAt };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new ApiError(409, 'تم شراء العنصر ده بالفعل.', 'ALREADY_OWNED');
    }
    throw e;
  }
}

/** Equips an owned frame or avatar. Cosmetics only; nothing else is equippable. */
export async function equipItem(userId: string, code: string) {
  const item = await prisma.storeItem.findUnique({ where: { code } });
  if (!item) throw new ApiError(404, 'العنصر مش موجود.', 'ITEM_NOT_FOUND');

  const owned = await prisma.userItem.findUnique({ where: { userId_itemId: { userId, itemId: item.id } } });
  if (!owned) throw new ApiError(403, 'لازم تشتري العنصر الأول.', 'NOT_OWNED');

  if (item.kind === 'FRAME') {
    if (!frameByCode(item.code)) throw new ApiError(400, 'الإطار مش متاح للتجهيز.', 'NOT_EQUIPPABLE');
    await prisma.user.update({ where: { id: userId }, data: { equippedFrame: item.code } });
    return { kind: 'FRAME' as const, value: item.code };
  }

  if (item.kind === 'AVATAR') {
    const url = avatarPathFor(item.code);
    const current = await prisma.profile.findUnique({ where: { userId }, select: { displayName: true } });
    await prisma.profile.upsert({
      where: { userId },
      create: { userId, displayName: '', avatarUrl: url },
      update: { avatarUrl: url }
    });
    return { kind: 'AVATAR' as const, value: url, hadProfile: Boolean(current) };
  }

  if (item.kind === 'TITLE') {
    const title = titleByCode(item.code);
    if (!title) throw new ApiError(400, 'اللقب مش متاح للتجهيز.', 'NOT_EQUIPPABLE');
    await prisma.user.update({ where: { id: userId }, data: { equippedTitle: title.code } });
    return { kind: 'TITLE' as const, value: title.code };
  }

  throw new ApiError(400, 'النوع ده مش بيتجهّز — الباس بيتفعّل لوحده.', 'NOT_EQUIPPABLE');
}
