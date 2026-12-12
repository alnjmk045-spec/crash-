import { prisma } from './db';
import { pushToUser } from './push';
import { sendTelegramMessage, appUrl } from './telegram';
import { cairoMidnightUtc } from './shift';
import { bump, cairoDayKey } from './metrics';

/**
 * One evening nudge for members who have not been back today.
 *
 * Rules: at most one nudge per member per Cairo day (a unique row claims it
 * before anything is sent), never for someone who already claimed today's
 * login bonus, never for someone who switched the reminder off, and never for
 * an account created today. Web push and the Telegram bot are tried together;
 * a member with neither is skipped.
 */
export type NudgeResult = { candidates: number; nudged: number; skipped: number; pushSent: number; pushFailed: number; telegramSent: number };

export async function runDailyNudge(opts: { limit?: number; now?: Date } = {}): Promise<NudgeResult> {
  const now = opts.now ?? new Date();
  const day = cairoDayKey(now);
  const midnight = cairoMidnightUtc(now);
  const limit = Math.min(opts.limit ?? 300, 500);
  const result: NudgeResult = { candidates: 0, nudged: 0, skipped: 0, pushSent: 0, pushFailed: 0, telegramSent: 0 };

  const users = await prisma.user.findMany({
    where: {
      status: 'ACTIVE',
      dailyReminder: true,
      createdAt: { lt: midnight },
      OR: [{ telegramId: { not: null } }, { pushSubs: { some: {} } }]
    },
    select: { id: true, telegramId: true },
    take: limit * 2,
    orderBy: { createdAt: 'asc' }
  });
  result.candidates = users.length;
  if (users.length === 0) return result;

  const ids = users.map((u) => u.id);
  const [claimedToday, alreadyNudged] = await Promise.all([
    prisma.pointsLedger.findMany({
      where: { userId: { in: ids }, reason: 'DAILY_LOGIN', createdAt: { gte: midnight } },
      select: { userId: true }
    }),
    prisma.nudgeLog.findMany({ where: { day, userId: { in: ids } }, select: { userId: true } })
  ]);
  const skip = new Set<string>([...claimedToday.map((c: { userId: string }) => c.userId), ...alreadyNudged.map((n: { userId: string }) => n.userId)]);

  const text = [
    '🎁 <b>مكافأتك اليومية مستنياك</b>',
    '',
    'النهارده لسه ما استلمتهاش. افتح المنصة واستلمها في ثانية — وكل يوم بترجع فيه بيجيبلك نقاط أكتر.',
    '',
    'لو مش عايز التذكير ده، اقفله من الإعدادات.'
  ].join('\n');

  for (const u of users) {
    if (result.nudged >= limit) break;
    if (skip.has(u.id)) {
      result.skipped += 1;
      continue;
    }
    // Claim first: the unique (userId, day) row is what guarantees one nudge a day.
    try {
      await prisma.nudgeLog.create({ data: { userId: u.id, day, channel: u.telegramId ? 'telegram' : 'push' } });
    } catch {
      result.skipped += 1;
      continue;
    }

    if (u.telegramId) {
      const sent = await sendTelegramMessage(u.telegramId, text, {
        markdown: true,
        keyboard: [[{ text: '🎁 استلم المكافأة', url: appUrl('/rewards') }], [{ text: '⚙️ إيقاف التذكير', url: appUrl('/settings') }]]
      }).catch(() => null);
      if (sent) result.telegramSent += 1;
    }

    const pushed = await pushToUser(u.id, {
      title: '🎁 مكافأتك اليومية مستنياك',
      body: 'افتح فورتريس واستلمها في ثانية.',
      url: '/rewards',
      tag: `daily-${day}`
    }).catch(() => ({ sent: 0, failed: 0 }));
    result.pushSent += pushed.sent;
    result.pushFailed += pushed.failed;
    result.nudged += 1;
  }

  // Write the delivery outcome down. The counts used to live only in this
  // run's return value, so the next day nobody could say whether a push ever
  // reached a device. `nudge_run` proves the job fired; these two say what it
  // managed to deliver.
  if (result.pushSent > 0) await bump('push_sent', result.pushSent);
  if (result.pushFailed > 0) await bump('push_failed', result.pushFailed);

  return result;
}
