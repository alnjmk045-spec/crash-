import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, handleError, ok, readJson, clientIp } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { createAgentSession, verifyAgentPassword } from '@/lib/club/agent-auth';
import { normalizeAgentCode } from '@/lib/club/agents';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  code: z.string().trim().min(2).max(32),
  password: z.string().min(6).max(200)
});

export async function POST(req: Request) {
  try {
    await checkRateLimit(`club-agent-login:${clientIp(req)}`, 10, 900);
    const body = schema.parse(await readJson(req));
    const code = normalizeAgentCode(body.code);

    const agent = await prisma.clubAgent.findUnique({ where: { code } });
    if (!agent || !agent.passwordHash) {
      throw new ApiError(401, 'بيانات الدخول غير صحيحة / Invalid agent credentials', 'CLUB_AGENT_BAD_CREDENTIALS');
    }
    const valid = await verifyAgentPassword(body.password, agent.passwordHash);
    if (!valid) {
      throw new ApiError(401, 'بيانات الدخول غير صحيحة / Invalid agent credentials', 'CLUB_AGENT_BAD_CREDENTIALS');
    }
    if (agent.status !== 'ACTIVE') {
      throw new ApiError(403, 'حساب الوكيل موقوف / Agent account suspended', 'CLUB_AGENT_SUSPENDED');
    }

    await prisma.clubAgent.update({ where: { id: agent.id }, data: { lastLoginAt: new Date() } });
    await createAgentSession(agent, req);
    await clubAudit(prisma, {
      actorType: 'AGENT',
      actorId: agent.id,
      action: 'CLUB_AGENT_LOGIN',
      targetType: 'ClubAgent',
      targetId: agent.id,
      meta: { code: agent.code }
    });

    return ok({ agent: { id: agent.id, code: agent.code, name: agent.name, commissionBps: agent.commissionBps } });
  } catch (e) {
    return handleError(e);
  }
}
