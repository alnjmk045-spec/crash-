import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { ticketSchema } from '@/lib/validation';
import { checkRateLimit } from '@/lib/rate-limit';
import { telegramAdminAlert } from '@/lib/notify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const tickets = await prisma.supportTicket.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { messages: true } } }
    });
    return ok({ items: tickets });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`ticket:${user.id}`, 5, 3600);
    const body = ticketSchema.parse(await readJson(req));
    const ticket = await prisma.supportTicket.create({
      data: {
        userId: user.id,
        subject: body.subject,
        category: body.category,
        messages: { create: { userId: user.id, body: body.body } }
      },
      include: { messages: true }
    });
    await telegramAdminAlert(`🎫 تذكرة دعم جديدة من ${user.username}: ${body.subject}`);
    return ok({ ticket }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
