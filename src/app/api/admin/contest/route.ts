import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { contestFields, contestSchema, closeContest, createContest, updateContest } from '@/lib/contest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'settings.read');
    const contests = await prisma.contest.findMany({ orderBy: { startsAt: 'desc' }, take: 50 });
    return ok({ contests });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'settings.write');
    const body = contestSchema.parse(await readJson(req));
    const contest = await createContest(body, user.id);
    return ok({ contest: { id: contest.id } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireStaff();
    await requirePermission(user, 'settings.write');
    const body = (await readJson(req)) as { id?: string; close?: boolean } & Record<string, unknown>;
    if (!body.id) return ok({ ok: false });
    if (body.close) {
      await closeContest(body.id);
      return ok({ ok: true });
    }
    const { id, close, ...rest } = body;
    const parsed = contestFields.partial().parse(rest);
    await updateContest(id, parsed);
    return ok({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
