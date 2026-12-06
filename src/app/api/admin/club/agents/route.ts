import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { clubAudit } from '@/lib/club/audit';
import { normalizeAgentCode } from '@/lib/club/agents';
import { generateAgentPassword, hashAgentPassword } from '@/lib/club/agent-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(120),
  email: z.string().email().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
  // Commission is not part of agent creation: a new agent is created at zero,
  // and the commission maths is left exactly as it is.
  password: z.string().min(8).max(200).optional()
});

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  commissionBps: z.number().int().min(0).max(3000).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().email().max(200).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
  resetPassword: z.boolean().optional()
});

export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'payouts.review');
    const agents = await prisma.clubAgent.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { _count: { select: { accounts: true, commissions: true } } }
    });
    return ok({
      agents: agents.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        email: a.email,
        phone: a.phone,
        status: a.status,
        commissionBps: a.commissionBps,
        balance: a.balance,
        hasLogin: Boolean(a.passwordHash),
        lastLoginAt: a.lastLoginAt,
        accounts: a._count.accounts,
        commissions: a._count.commissions,
        createdAt: a.createdAt
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'staff.manage');
    const body = createSchema.parse(await readJson(req));
    const code = normalizeAgentCode(body.code);
    if (!code) throw new ApiError(422, 'كود الوكيل غير صالح / Invalid agent code', 'BAD_AGENT_CODE');

    const exists = await prisma.clubAgent.findUnique({ where: { code } });
    if (exists) throw new ApiError(409, 'كود الوكيل مستخدم بالفعل / Agent code already exists', 'AGENT_CODE_TAKEN');

    const plain = body.password || generateAgentPassword();
    const agent = await prisma.clubAgent.create({
      data: {
        code,
        name: body.name,
        email: body.email ?? null,
        phone: body.phone ?? null,
        commissionBps: 0,
        passwordHash: await hashAgentPassword(plain)
      }
    });
    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'CLUB_AGENT_CREATED',
      targetType: 'ClubAgent',
      targetId: agent.id,
      meta: { code: agent.code }
    });
    // The generated password is returned exactly once so the owner can hand it
    // to the agent. It is never stored in plain text or written to the audit log.
    return ok({ agent: { id: agent.id, code: agent.code, name: agent.name }, password: body.password ? undefined : plain }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'staff.manage');
    const body = patchSchema.parse(await readJson(req));
    const data: Record<string, unknown> = {};
    if (body.status) data.status = body.status;
    if (body.commissionBps !== undefined) data.commissionBps = body.commissionBps;
    if (body.name) data.name = body.name;
    if (body.email !== undefined) data.email = body.email;
    if (body.phone !== undefined) data.phone = body.phone;
    if (body.note !== undefined) data.note = body.note;

    let newPassword: string | undefined;
    if (body.resetPassword) {
      newPassword = generateAgentPassword();
      data.passwordHash = await hashAgentPassword(newPassword);
    }

    const agent = await prisma.clubAgent.update({ where: { id: body.id }, data });
    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'CLUB_AGENT_UPDATED',
      targetType: 'ClubAgent',
      targetId: agent.id,
      meta: { changed: Object.keys(data).filter((k) => k !== 'passwordHash'), passwordReset: Boolean(body.resetPassword) }
    });
    return ok({ agent: { id: agent.id, code: agent.code, status: agent.status, commissionBps: agent.commissionBps }, password: newPassword });
  } catch (e) {
    return handleError(e);
  }
}
