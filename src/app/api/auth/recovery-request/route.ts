import { prisma } from '@/lib/db';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  identifier: z.string().trim().min(3, 'اكتب بريدك أو اسم المستخدم').max(120),
  note: z.string().trim().max(400).optional()
});

/**
 * POST /api/auth/recovery-request
 *
 * The way back in for a member who cannot receive email.
 *
 * Email delivery is not reliable on this platform (no verified sending domain),
 * so a reset link mailed to an address is not a recovery path. This raises the
 * request as a support ticket instead: it lands in the support inbox, the owner
 * answers it there, and an admin issues a single-use reset link through
 * /api/admin/reset-link and hands it over on a channel the member actually has.
 *
 * The answer is always the same shape whether or not the account exists, so the
 * endpoint cannot be used to discover which emails or usernames are registered.
 */
export async function POST(req: Request) {
  try {
    const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
    await checkRateLimit(`recovery-request:${ip}`, 3, 3600);

    const body = schema.parse(await readJson(req));
    const id = body.identifier.replace(/^@/, '');

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: { equals: id, mode: 'insensitive' } }, { username: { equals: id, mode: 'insensitive' } }]
      },
      select: { id: true, username: true }
    });

    if (user) {
      // One open request per member: a second tap must not open a second ticket.
      const open = await prisma.supportTicket.findFirst({
        where: { userId: user.id, category: 'account', status: 'OPEN' },
        select: { id: true }
      });
      if (!open) {
        await prisma.supportTicket.create({
          data: {
            userId: user.id,
            subject: 'طلب استعادة كلمة مرور',
            category: 'account',
            priority: 'high',
            messages: {
              create: {
                userId: user.id,
                body: [
                  'طلب استعادة كلمة مرور من شاشة الدخول.',
                  `اسم المستخدم: ${user.username}`,
                  body.note ? `ملاحظة العضو: ${body.note}` : null,
                  'الرابط المرسل بالبريد مش بيوصل، فالمطلوب رابط استعادة من الإدارة يتسلّم للعضو على قناة بيستخدمها.'
                ]
                  .filter(Boolean)
                  .join('\n')
              }
            }
          }
        });
      }
    }

    return ok({ received: true });
  } catch (e) {
    return handleError(e);
  }
}
