import { timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/db';
import { notify } from '@/lib/notify';
import { pushToUser } from '@/lib/push';
import { ok, fail, handleError } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * The notification watcher.
 *
 * It reads money state that the payout and withdrawal routes already wrote and
 * turns the changes into notifications. It never writes inside those paths:
 * Kareem's rule (2026-12-06) keeps that code untouched, so the notification is
 * derived here instead of hooked in there.
 *
 * It also flushes pushes that were held through the Cairo quiet window.
 *
 * Called by the external scheduler with `Authorization: Bearer $CRON_SECRET`,
 * every five minutes. Safe to call repeatedly: a keyset cursor means each row
 * is notified once.
 */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get('authorization') || '';
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

const egp = (cents: number) =>
  `${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م`;

type Cursor = { lastTs: Date; lastId: string };

async function readCursor(source: string): Promise<Cursor | null> {
  const row = await prisma.notifyWatchCursor.findUnique({ where: { source } });
  return row ? { lastTs: row.lastTs, lastId: row.lastId } : null;
}

async function writeCursor(source: string, lastTs: Date, lastId: string) {
  await prisma.notifyWatchCursor.upsert({
    where: { source },
    create: { source, lastTs, lastId },
    update: { lastTs, lastId }
  });
}

/** A first run starts from now: history is not replayed as a notification storm. */
async function startCursor(source: string, now: Date): Promise<null> {
  await writeCursor(source, now, '');
  return null;
}

async function flushPending(now: Date) {
  const due = await prisma.pendingPush.findMany({
    where: { sentAt: null, notBefore: { lte: now } },
    orderBy: { notBefore: 'asc' },
    take: 100
  });
  let delivered = 0;
  for (const row of due) {
    const res = await pushToUser(row.userId, {
      title: row.title,
      body: row.body ?? undefined,
      url: row.url ?? '/notifications',
      tag: row.tag ?? undefined
    }).catch(() => null);
    await prisma.pendingPush
      .update({ where: { id: row.id }, data: { sentAt: new Date(), attempts: { increment: 1 } } })
      .catch(() => null);
    if (res && res.sent > 0) delivered += 1;
  }
  return { held: due.length, delivered };
}

type PayoutRow = { id: string; userId: string; status: string; amountCents: number; note: string | null; at: Date };

async function scanPayouts(now: Date) {
  const source = 'payout';
  const cursor = (await readCursor(source)) ?? (await startCursor(source, now));
  if (!cursor) return { notified: 0, seeded: true };

  const rows = await prisma.$queryRaw<PayoutRow[]>`
    SELECT id, "userId", status::text AS status, "amountCents", note, COALESCE("paidAt", "reviewedAt") AS at
    FROM "Payout"
    WHERE COALESCE("paidAt", "reviewedAt") IS NOT NULL
      AND (COALESCE("paidAt", "reviewedAt"), id) > (${cursor.lastTs}, ${cursor.lastId})
      AND status IN ('APPROVED', 'REJECTED', 'PAID')
    ORDER BY COALESCE("paidAt", "reviewedAt") ASC, id ASC
    LIMIT 50`;

  let notified = 0;
  for (const row of rows) {
    const amount = egp(row.amountCents);
    const copy =
      row.status === 'REJECTED'
        ? { title: 'طلب السحب اترفض', body: `${amount} — ${row.note?.slice(0, 160) || 'راجع تفاصيل الطلب من المحفظة.'}` }
        : row.status === 'PAID'
          ? { title: 'تم تحويل السحب 💰', body: `${amount} اتحولت لحسابك.` }
          : { title: 'طلب السحب اتوافق عليه ✅', body: `${amount} في الطريق للتحويل.` };
    await notify({ userId: row.userId, type: 'EARNINGS', title: copy.title, body: copy.body, link: '/wallet', urgency: 'urgent' }).catch(() => null);
    notified += 1;
    await writeCursor(source, row.at, row.id);
  }
  return { notified, seeded: false };
}

type RedemptionRow = { id: string; userId: string; credits: number; kind: string; at: Date };

async function scanRedemptions(now: Date) {
  const source = 'offerwall_redemption';
  const cursor = (await readCursor(source)) ?? (await startCursor(source, now));
  if (!cursor) return { notified: 0, seeded: true };

  const rows = await prisma.$queryRaw<RedemptionRow[]>`
    SELECT id, "userId", credits, kind::text AS kind, "appliedAt" AS at
    FROM "OfferwallRedemption"
    WHERE "appliedAt" IS NOT NULL
      AND ("appliedAt", id) > (${cursor.lastTs}, ${cursor.lastId})
      AND status = 'APPLIED'
    ORDER BY "appliedAt" ASC, id ASC
    LIMIT 50`;

  let notified = 0;
  for (const row of rows) {
    await notify({
      userId: row.userId,
      type: 'SYSTEM',
      title: 'مكافأتك جاهزة 🎁',
      body: `طلب استبدال ${row.credits.toLocaleString('en-US')} كريديت اتنفّذ.`,
      link: '/rewards',
      urgency: 'urgent'
    }).catch(() => null);
    notified += 1;
    await writeCursor(source, row.at, row.id);
  }
  return { notified, seeded: false };
}

export async function GET(req: Request) {
  try {
    if (!authorized(req)) return fail(401, 'غير مصرّح', 'UNAUTHORIZED');
    const now = new Date();
    const [held, payouts, redemptions] = await Promise.all([flushPending(now), scanPayouts(now), scanRedemptions(now)]);
    return ok({ ranAt: now.toISOString(), held, payouts, redemptions });
  } catch (e) {
    return handleError(e);
  }
}
