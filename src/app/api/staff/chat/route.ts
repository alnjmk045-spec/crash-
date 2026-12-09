import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { staffApiContext } from '@/lib/staff/api';
import { assertChannelAccess, channelMessages, listChannels, openDirectChannel, ChatError } from '@/lib/staff/chat';
import { notifyMany } from '@/lib/staff/notify';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET                  — the channels I may open
 * GET ?channelId=      — messages in one channel (access re-checked here)
 * POST { channelId, body } — send a message
 * POST { dmWith }      — open or reuse a direct channel with another staff member
 *
 * A refusal is a 403, never an empty list: "you may not read this" and "there is
 * nothing here" must not look the same. No endpoint lists messages across
 * channels, so there is nothing to search sideways with.
 */
export async function GET(req: Request) {
  try {
    const ctx = await staffApiContext();
    const url = new URL(req.url);
    const channelId = url.searchParams.get('channelId');

    if (!channelId) {
      const channels = await listChannels(ctx.actor, ctx.userId);
      return ok({ channels });
    }

    const { channel, decision } = await assertChannelAccess(ctx.actor, ctx.userId, channelId);
    const messages = await channelMessages(channel.id);
    return ok({
      channel,
      messages: messages.map((m) => ({
        ...m,
        body: m.deletedAt ? null : m.body
      })),
      canPost: decision.canPost,
      audience: decision.audience
    });
  } catch (e) {
    if (e instanceof ChatError) return fail(e.status, e.message, e.code);
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await staffApiContext();
    const body = (await readJson(req)) as { channelId?: string; body?: string; dmWith?: string };

    if (body.dmWith) {
      const channel = await openDirectChannel(ctx.userId, body.dmWith);
      return ok({ channel });
    }

    await checkRateLimit(`staff-chat:${ctx.userId}`, 30, 60);

    if (!body.channelId) return fail(422, 'القناة مطلوبة', 'VALIDATION');
    const text = (body.body ?? '').trim();
    if (text.length < 1) return fail(422, 'الرسالة فارغة', 'VALIDATION');
    if (text.length > 4000) return fail(422, 'الرسالة أطول من 4000 حرف', 'VALIDATION');

    const { channel, decision } = await assertChannelAccess(ctx.actor, ctx.userId, body.channelId);
    if (!decision.canPost) return fail(403, 'لا تملك صلاحية الكتابة في هذه القناة', 'FORBIDDEN');

    const message = await prisma.staffMessage.create({
      data: { channelId: channel.id, authorId: ctx.userId, body: text },
      select: {
        id: true,
        body: true,
        createdAt: true,
        author: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
      }
    });

    // Tell the people who can read this channel, minus the author.
    const recipients =
      channel.kind === 'department' && channel.department
        ? (
            await prisma.staffMember.findMany({
              where: { department: channel.department, active: true },
              select: { userId: true }
            })
          ).map((r) => r.userId)
        : channel.kind === 'direct'
          ? (
              await prisma.staffChannelMember.findMany({ where: { channelId: channel.id }, select: { userId: true } })
            ).map((r) => r.userId)
          : [];
    const others = recipients.filter((id) => id !== ctx.userId);
    if (others.length) {
      await notifyMany(others, {
        kind: 'chat',
        title: channel.kind === 'direct' ? 'رسالة جديدة' : `${channel.titleAr}`,
        body: text.slice(0, 120),
        href: `/staff/chat?channel=${channel.id}`,
        channelId: channel.id
      });
    }

    return ok({ message });
  } catch (e) {
    if (e instanceof ChatError) return fail(e.status, e.message, e.code);
    return handleError(e);
  }
}
