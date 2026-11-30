import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { alertAdmins } from '@/lib/admin-alerts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  subject: z.string().trim().min(3).max(140).optional(),
  reason: z.string().trim().max(300).optional(),
  transcript: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000)
      })
    )
    .max(40)
    .default([])
});

/**
 * Escalate an AI conversation to a human agent.
 *
 * The full transcript is written into the ticket as the opening message, so the
 * agent picks up exactly where the bot stopped instead of asking the user to
 * repeat themselves. Nothing is invented: the transcript is what the browser
 * actually sent.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`handoff:${user.id}`, 4, 3600);

    const body = schema.parse(await readJson(req));

    const subject = body.subject?.trim() || 'طلب مساعدة من المساعد الذكي';

    const transcriptText = body.transcript.length
      ? body.transcript
          .map((t) => `${t.role === 'user' ? '👤 المستخدم' : '🤖 المساعد'}: ${t.content.trim()}`)
          .join('\n\n')
      : '(لا يوجد سجل محادثة سابق)';

    const opening = [
      '📋 محادثة محوّلة من المساعد الذكي',
      body.reason ? `السبب: ${body.reason}` : null,
      '',
      '— سجل المحادثة —',
      transcriptText,
      '',
      '— نهاية السجل —',
      'المستخدم يطلب متابعة بشرية لهذه الحالة.'
    ]
      .filter(Boolean)
      .join('\n');

    const ticket = await prisma.supportTicket.create({
      data: {
        userId: user.id,
        subject: subject.slice(0, 140),
        category: 'ai-handoff',
        priority: 'high',
        messages: {
          create: {
            userId: user.id,
            body: opening.slice(0, 12000)
          }
        }
      },
      select: { id: true, subject: true, status: true, createdAt: true }
    });

    await alertAdmins({
      kind: 'TICKET',
      title: `محادثة محوّلة لموظف من @${user.username}`,
      body: `${subject.slice(0, 100)} · ${body.transcript.length} رسالة في السجل`,
      link: `/admin/tickets`,
      excludeUserIds: [user.id]
    }).catch(() => null);

    return ok(
      {
        ticket,
        message:
          'تم تحويل المحادثة إلى فريق الدعم. سيرد عليك موظف في أقرب وقت، وسجل المحادثة كامل معه.'
      },
      { status: 201 }
    );
  } catch (e) {
    return handleError(e);
  }
}

/** Whether a human agent is reachable right now (used by the widget UI). */
export async function GET() {
  try {
    const [open, pending] = await Promise.all([
      prisma.supportTicket.count({ where: { status: 'OPEN' } }).catch(() => 0),
      prisma.supportTicket.count({ where: { status: 'PENDING_USER' } }).catch(() => 0)
    ]);
    return ok({ available: true, queue: open + pending });
  } catch (e) {
    return handleError(e);
  }
}
