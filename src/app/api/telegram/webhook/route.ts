import { prisma } from '@/lib/db';
import { awardPoints } from '@/lib/points';
import { notify } from '@/lib/notify';
import { audit } from '@/lib/audit';
import { sendTelegramMessage, isTelegramOwner, esc, findUserByHandle, getTelegramConfig } from '@/lib/telegram';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type TgUpdate = {
  update_id: number;
  message?: {
    message_id: number;
    from?: { id: number; first_name?: string; username?: string };
    chat: { id: number; type: string };
    text?: string;
  };
};

const HELP_USER = [
  '<b>أوامر بوت فورتريس</b>',
  '/start — بدء الاستخدام',
  '/id — عرض آيدي تليجرام بتاعك',
  '/link &lt;كود&gt; — ربط حسابك في المنصة',
  '/balance — رصيدك ونقاطك',
  '/help — قائمة الأوامر'
].join('\n');

const HELP_OWNER = [
  HELP_USER,
  '',
  '<b>أوامر المالك</b>',
  '/credit &lt;يوزر&gt; &lt;نقاط&gt; [ملاحظة] — إضافة نقاط',
  '/cash &lt;يوزر&gt; &lt;جنيه&gt; [ملاحظة] — إضافة رصيد مالي',
  '/stats — إحصائيات المنصة'
].join('\n');

/** Webhook endpoint registered with Telegram (see scripts/telegram-setup.ts). */
export async function POST(req: Request) {
  // Telegram expects a fast 200. We do the work inline but never throw.
  let update: TgUpdate;
  try {
    update = (await req.json()) as TgUpdate;
  } catch {
    return Response.json({ ok: true });
  }

  const msg = update.message;
  if (!msg?.text || !msg.from) return Response.json({ ok: true });

  const chatId = msg.chat.id;
  const fromId = msg.from.id;
  const text = msg.text.trim();
  const owner = await isTelegramOwner(fromId);

  try {
    // Support "/command@BotName args"
    const [rawCmd, ...args] = text.split(/\s+/);
    const cmd = rawCmd.toLowerCase().split('@')[0];

    switch (cmd) {
      case '/start': {
        // Deep link: t.me/FortressCare?start=CODE
        const code = args[0];
        if (code) {
          const linked = await linkByCode(code, fromId);
          if (linked) {
            await sendTelegramMessage(chatId, `✅ تم ربط حسابك <b>@${esc(linked.username)}</b> بنجاح.`, { markdown: true });
            break;
          }
        }
        await sendTelegramMessage(
          chatId,
          `أهلًا بيك في <b>فورتريس</b> 🛡️\nآيدي تليجرام بتاعك: <code>${fromId}</code>\n\n${owner ? HELP_OWNER : HELP_USER}`,
          { markdown: true }
        );
        break;
      }

      case '/help': {
        await sendTelegramMessage(chatId, owner ? HELP_OWNER : HELP_USER, { markdown: true });
        break;
      }

      case '/id': {
        await sendTelegramMessage(
          chatId,
          `آيدي تليجرام بتاعك: <code>${fromId}</code>\nيوزرنيم: ${msg.from.username ? '@' + esc(msg.from.username) : '—'}`,
          { markdown: true }
        );
        break;
      }

      case '/link': {
        const code = args[0];
        if (!code) {
          await sendTelegramMessage(chatId, 'ابعت الكود كده: <code>/link ABC12345</code>', { markdown: true });
          break;
        }
        const linked = await linkByCode(code, fromId);
        await sendTelegramMessage(
          chatId,
          linked ? `✅ تم ربط حسابك <b>@${esc(linked.username)}</b>.` : '❌ الكود غلط أو انتهت صلاحيته. اطلب كود جديد من إعدادات حسابك.',
          { markdown: true }
        );
        break;
      }

      case '/balance': {
        const user = await prisma.user.findUnique({
          where: { telegramId: String(fromId) },
          select: { username: true, pointsBalance: true, earningsLedger: { where: { status: 'PAYABLE' }, select: { amountCents: true } } }
        });
        if (!user) {
          await sendTelegramMessage(chatId, 'حسابك مش مربوط لسه. من إعدادات حسابك في المنصة اطلب كود ربط وابعته هنا: <code>/link الكود</code>', { markdown: true });
          break;
        }
        const payable = user.earningsLedger.reduce((a, r) => a + r.amountCents, 0) / 100;
        await sendTelegramMessage(
          chatId,
          `<b>رصيد @${esc(user.username)}</b>\n⭐ النقاط: ${user.pointsBalance.toLocaleString('en-US')}\n💰 أرباح قابلة للسحب: ${payable.toLocaleString('en-US')} جنيه`,
          { markdown: true }
        );
        break;
      }

      /* ----------------------- owner-only commands ----------------------- */
      case '/credit': {
        if (!owner) {
          await sendTelegramMessage(chatId, 'الأمر ده للمالك بس.');
          break;
        }
        const [handle, ptsRaw, ...noteParts] = args;
        const pts = Number(ptsRaw);
        if (!handle || !Number.isFinite(pts) || pts <= 0) {
          await sendTelegramMessage(chatId, 'الاستخدام: <code>/credit @user 5000 ملاحظة</code>', { markdown: true });
          break;
        }
        const target = await findUserByHandle(handle);
        if (!target) {
          await sendTelegramMessage(chatId, `❌ مفيش مستخدم بالاسم ${esc(handle)}`);
          break;
        }
        const note = noteParts.join(' ') || 'إضافة رصيد من تليجرام';
        await awardPoints({
          userId: target.id,
          amount: Math.round(pts),
          reason: 'ADMIN_ADJUSTMENT',
          note,
          idempotencyKey: `tg-credit:${update.update_id}`
        });
        await notify({
          userId: target.id,
          type: 'SYSTEM',
          title: 'تمت إضافة نقاط لرصيدك 🎁',
          body: `أضافت الإدارة ${Math.round(pts).toLocaleString('en-US')} نقطة لرصيدك. ${note}`,
          link: '/wallet'
        });
        await audit({
          actorId: target.id,
          action: 'BALANCE_CREDIT',
          targetType: 'user',
          targetId: target.id,
          metadata: { via: 'telegram', points: Math.round(pts), note }
        });
        await sendTelegramMessage(chatId, `✅ تمت إضافة ${Math.round(pts).toLocaleString('en-US')} نقطة لـ @${esc(target.username)}`);
        break;
      }

      case '/cash': {
        if (!owner) {
          await sendTelegramMessage(chatId, 'الأمر ده للمالك بس.');
          break;
        }
        const [handle, egpRaw, ...noteParts] = args;
        const egp = Number(egpRaw);
        if (!handle || !Number.isFinite(egp) || egp <= 0) {
          await sendTelegramMessage(chatId, 'الاستخدام: <code>/cash @user 50 ملاحظة</code>', { markdown: true });
          break;
        }
        const target = await findUserByHandle(handle);
        if (!target) {
          await sendTelegramMessage(chatId, `❌ مفيش مستخدم بالاسم ${esc(handle)}`);
          break;
        }
        const note = noteParts.join(' ') || 'إضافة رصيد مالي من تليجرام';
        await prisma.earningsLedger.create({
          data: {
            userId: target.id,
            amountCents: Math.round(egp * 100),
            currency: 'EGP',
            reason: 'ADJUSTMENT',
            status: 'PAYABLE',
            refType: 'admin_credit',
            note,
            idempotencyKey: `tg-cash:${update.update_id}`
          }
        });
        await notify({
          userId: target.id,
          type: 'EARNINGS',
          title: 'تمت إضافة رصيد مالي 💰',
          body: `أضافت الإدارة ${egp.toLocaleString('en-US')} جنيه لأرباحك القابلة للسحب. ${note}`,
          link: '/wallet'
        });
        await audit({
          actorId: target.id,
          action: 'BALANCE_CREDIT',
          targetType: 'user',
          targetId: target.id,
          metadata: { via: 'telegram', egp, note }
        });
        await sendTelegramMessage(chatId, `✅ تمت إضافة ${egp.toLocaleString('en-US')} جنيه لـ @${esc(target.username)}`);
        break;
      }

      case '/stats': {
        if (!owner) {
          await sendTelegramMessage(chatId, 'الأمر ده للمالك بس.');
          break;
        }
        const [users, videos, pendingPayouts, openReports] = await Promise.all([
          prisma.user.count(),
          prisma.video.count({ where: { status: 'PUBLISHED' } }),
          prisma.payout.count({ where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] } } }),
          prisma.report.count({ where: { status: 'OPEN' } })
        ]);
        await sendTelegramMessage(
          chatId,
          `<b>إحصائيات فورتريس</b>\n👥 المستخدمين: ${users.toLocaleString('en-US')}\n🎬 الفيديوهات: ${videos.toLocaleString('en-US')}\n💸 طلبات صرف معلّقة: ${pendingPayouts}\n🚩 بلاغات مفتوحة: ${openReports}`,
          { markdown: true }
        );
        break;
      }

      default:
        await sendTelegramMessage(chatId, `أمر غير معروف. ابعت /help عشان تشوف الأوامر المتاحة.`);
    }
  } catch (e) {
    console.error('telegram webhook error', e);
  }

  return Response.json({ ok: true });
}

/** Validates a one-time code and attaches the Telegram id to the account. */
async function linkByCode(code: string, telegramId: number) {
  const normalized = code.trim().toUpperCase();
  const user = await prisma.user.findFirst({
    where: { telegramLinkCode: normalized, telegramLinkExpires: { gt: new Date() } },
    select: { id: true, username: true }
  });
  if (!user) return null;
  // Detach this Telegram id from any other account first (unique constraint).
  await prisma.user.updateMany({ where: { telegramId: String(telegramId) }, data: { telegramId: null } });
  await prisma.user.update({
    where: { id: user.id },
    data: { telegramId: String(telegramId), telegramLinkCode: null, telegramLinkExpires: null }
  });
  return user;
}

/** Simple health probe so the owner can confirm the webhook is deployed. */
export async function GET() {
  const { token, ownerId } = await getTelegramConfig();
  return Response.json({ ok: true, configured: Boolean(token), ownerSet: Boolean(ownerId) });
}
