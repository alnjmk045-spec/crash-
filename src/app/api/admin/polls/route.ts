import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { pollSchema } from '@/lib/polls';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'settings.read');
    const polls = await prisma.poll.findMany({ orderBy: { createdAt: 'desc' }, take: 100, include: { _count: { select: { votes: true } } } });
    return ok({ polls: polls.map((p) => ({ id: p.id, question: p.question, options: p.options, active: p.active, endsAt: p.endsAt, votes: p._count.votes })) });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'community.moderate');
    const body = pollSchema.parse(await readJson(req));
    const poll = await prisma.poll.create({
      data: { question: body.question, options: body.options, endsAt: body.endsAt ? new Date(body.endsAt) : null }
    });
    return ok({ poll: { id: poll.id } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'community.moderate');
    const body = (await readJson(req)) as { id?: string; active?: boolean };
    if (!body.id || typeof body.active !== 'boolean') return ok({ ok: false });
    await prisma.poll.update({ where: { id: body.id }, data: { active: body.active } });
    return ok({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
