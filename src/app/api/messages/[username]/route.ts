import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { assertCanMessage, findPeer, isBlockedEitherWay, isTyping, typingScope, DM_MAX_LEN } from '@/lib/dm';
import { notify } from '@/lib/notify';
import { pushToUser } from '@/lib/push';
import { z } from 'zod';
import { isChatMediaUrl, mediaPreviewText } from '@/lib/chat-media';
import { assertUgcTerms } from '@/lib/ugc-terms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { username: string } };

function tick(m: { deliveredAt: Date | null; readAt: Date | null }): 'sent' | 'delivered' | 'read' {
  return m.readAt ? 'read' : m.deliveredAt ? 'delivered' : 'sent';
}

/** Thread with one person. Opening it marks their messages to me as delivered and read. */
export async function GET(_req: Request, { params }: Params) {
  try {
    const me = await requireUser();
    await checkRateLimit(`dm-thread:${me.id}`, 240, 60);
    const peer = await findPeer(params.username);
    if (peer.id === me.id) throw new ApiError(422, 'لا يمكنك مراسلة نفسك', 'DM_SELF');
    const blockedByMe = (await prisma.userBlock.count({ where: { blockerId: me.id, blockedId: peer.id } })) > 0;
    const blocked = await isBlockedEitherWay(me.id, peer.id);

    const now = new Date();
    if (!blocked) {
      await prisma.directMessage.updateMany({
        where: { senderId: peer.id, recipientId: me.id, OR: [{ readAt: null }, { deliveredAt: null }] },
        data: { readAt: now, deliveredAt: now }
      });
    }
    const rows = await prisma.directMessage.findMany({
      where: { OR: [{ senderId: me.id, recipientId: peer.id }, { senderId: peer.id, recipientId: me.id }] },
      orderBy: { createdAt: 'desc' },
      take: 100
    });
    const messages = rows
      .reverse()
      .filter((m) => !(blocked && m.senderId === peer.id && m.createdAt > now)) // nothing new once blocked
      .map((m) => ({
        id: m.id,
        mine: m.senderId === me.id,
        body: m.body,
        mediaUrl: m.mediaUrl,
        mediaType: m.mediaType,
        createdAt: m.createdAt,
        status: m.senderId === me.id ? tick(m) : undefined
      }));
    return ok({
      peer: { username: peer.username, displayName: peer.profile?.displayName ?? peer.username, avatarUrl: peer.profile?.avatarUrl ?? null },
      messages,
      peerTyping: blocked ? false : await isTyping(typingScope(me.id, peer.id), peer.id),
      blockedByMe,
      canSend: !blocked && peer.status === 'ACTIVE' && peer.profile?.dmEnabled !== false
    });
  } catch (e) {
    return handleError(e);
  }
}

const sendSchema = z
  .object({
    body: z.string().trim().max(DM_MAX_LEN).default(''),
    mediaUrl: z.string().max(600).optional(),
    mediaType: z.enum(['image', 'audio', 'video']).optional()
  })
  .refine((v) => v.body.length > 0 || (v.mediaUrl && v.mediaType), 'اكتب رسالة أو أرفق ملف')
  .refine((v) => !!v.mediaUrl === !!v.mediaType, 'بيانات الملف ناقصة');

export async function POST(req: Request, { params }: Params) {
  try {
    const me = await requireUser();
    // Google Play build: content rules must be accepted before posting.
    await assertUgcTerms(me.id);
    // 20 messages a minute and 300 an hour per sender.
    await checkRateLimit(`dm-send-min:${me.id}`, 20, 60);
    await checkRateLimit(`dm-send-hour:${me.id}`, 300, 3600);
    const { body, mediaUrl, mediaType } = sendSchema.parse(await readJson(req));
    if (mediaUrl && mediaType && !isChatMediaUrl(mediaUrl, mediaType, me.id)) {
      throw new ApiError(422, 'ملف غير صالح', 'BAD_MEDIA');
    }
    const preview = body || mediaPreviewText(mediaType);
    const peer = await findPeer(params.username);
    await assertCanMessage(me, peer);
    // Brand-new conversations are limited so nobody can mass-DM strangers.
    const existing = await prisma.directMessage.count({
      where: { OR: [{ senderId: me.id, recipientId: peer.id }, { senderId: peer.id, recipientId: me.id }] }
    });
    if (existing === 0) await checkRateLimit(`dm-new:${me.id}`, 15, 3600);

    const message = await prisma.directMessage.create({ data: { senderId: me.id, recipientId: peer.id, body, mediaUrl: mediaUrl ?? null, mediaType: mediaType ?? null } });
    await prisma.chatTyping.deleteMany({ where: { scope: typingScope(me.id, peer.id), userId: me.id } });
    const link = `/messages?u=${me.username}`;
    const title = `رسالة جديدة من @${me.username}`;
    const unreadNotif = await prisma.notification.findFirst({ where: { userId: peer.id, link, read: false }, select: { id: true } }).catch(() => null);
    if (unreadNotif) {
      // Keep one bell entry per conversation, but still ping the device.
      await prisma.notification.update({ where: { id: unreadNotif.id }, data: { body: preview.slice(0, 80), createdAt: new Date() } }).catch(() => null);
      await pushToUser(peer.id, { title, body: preview.slice(0, 80), url: link, tag: `dm:${me.username}` }).catch(() => null);
    } else {
      await notify({ userId: peer.id, type: 'SYSTEM', title, body: preview.slice(0, 80), link }).catch(() => null);
    }
    return ok({ message: { id: message.id, mine: true, body: message.body, mediaUrl: message.mediaUrl, mediaType: message.mediaType, createdAt: message.createdAt, status: 'sent' } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
