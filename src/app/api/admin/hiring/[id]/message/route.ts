import { z } from 'zod';
import { createHash } from 'crypto';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { audit } from '@/lib/audit';
import { sendTelegramMessageDetailed } from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * One message from staff to an applicant, delivered by the bot to the chat the
 * applicant applied from. Nothing here runs on its own: a human writes the text
 * and presses send, and every attempt (delivered or refused) is audited.
 *
 * The applicant sees a normal Telegram message from the FORTRESS bot. They never
 * see the internal note, their stored chat id, or any staff-only field.
 */

const messageSchema = z.object({ text: z.string().trim().min(1).max(1500) });

/** Same text to the same application inside this window is treated as a double click. */
const DUPLICATE_WINDOW_MS = 60_000;
/** Per-instance guard so a fast double click cannot even reach the duplicate query. */
const inflight = new Map<string, number>();

function textHash(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

/** Telegram's refusals, said plainly in Arabic instead of a raw API string. */
function describeFailure(error: string | undefined): string {
  const e = (error ?? '').toLowerCase();
  if (!e) return 'تلجرام ما ردّش. جرّب تاني بعد لحظة.';
  if (e.includes('no bot token')) return 'البوت مش مضبوط على السيرفر، فمفيش رسالة اتبعتت.';
  if (e.includes('blocked')) return 'المتقدم قافل البوت، فتلجرام رفض الرسالة.';
  if (e.includes('chat not found') || e.includes('user not found')) return 'مفيش محادثة مفتوحة بين المتقدم والبوت، فتلجرام رفض الرسالة.';
  if (e.includes('deactivated')) return 'حساب تلجرام بتاع المتقدم مقفول، فمفيش رسالة وصلت.';
  if (e.includes('too many requests')) return 'تلجرام بيحدد عدد الرسائل دلوقتي. استنى دقيقة وجرّب تاني.';
  return `تلجرام رفض الرسالة: ${error}`;
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'hiring.manage');
    const { text } = messageSchema.parse(await readJson(req));

    const application = await prisma.hiringApplication.findUnique({
      where: { id: params.id },
      select: { id: true, name: true, jobTitle: true, telegramId: true }
    });
    if (!application) return fail(404, 'الطلب غير موجود', 'NOT_FOUND');
    if (!application.telegramId) {
      return fail(400, 'الطلب ده مش جاي من تلجرام، فمفيش محادثة نبعت عليها.', 'NO_TELEGRAM');
    }

    const hash = textHash(text);
    const key = `${application.id}:${hash}`;
    const now = Date.now();
    if (now - (inflight.get(key) ?? 0) < DUPLICATE_WINDOW_MS) {
      return fail(429, 'الرسالة دي اتبعتت حالًا. استنى شوية قبل ما تبعتها تاني.', 'DUPLICATE');
    }
    // Durable check: the same text to the same application in the last minute.
    const recentSame = await prisma.auditLog.findFirst({
      where: {
        action: 'SUPPORT_REPLY',
        targetType: 'hiring_application',
        targetId: application.id,
        createdAt: { gte: new Date(now - DUPLICATE_WINDOW_MS) },
        metadata: { path: ['textHash'], equals: hash }
      },
      select: { id: true }
    });
    if (recentSame) {
      return fail(429, 'الرسالة دي اتبعتت حالًا. استنى شوية قبل ما تبعتها تاني.', 'DUPLICATE');
    }

    if (inflight.size > 500) inflight.clear();
    inflight.set(key, now);

    // markdown: false keeps the admin's text literal — no HTML parsing, no surprises.
    const sent = await sendTelegramMessageDetailed(application.telegramId, text, { markdown: false });

    await audit({
      actorId: user.id,
      action: 'SUPPORT_REPLY',
      targetType: 'hiring_application',
      targetId: application.id,
      metadata: {
        event: 'hiring_message',
        jobTitle: application.jobTitle,
        textHash: hash,
        chars: text.length,
        text,
        delivered: sent.ok,
        error: sent.ok ? null : (sent.error ?? null),
        messageId: sent.ok ? (sent.messageId ?? null) : null
      }
    });

    if (!sent.ok) {
      inflight.delete(key);
      return fail(502, describeFailure(sent.error), 'TELEGRAM_FAILED');
    }
    return ok({ delivered: true, messageId: sent.messageId ?? null });
  } catch (e) {
    return handleError(e);
  }
}
