import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { createClubSession, hashClubPassword } from '@/lib/club/auth';
import { assertAdult, assertCountryAllowed } from '@/lib/club/compliance';
import { findActiveAgent, normalizeAgentCode } from '@/lib/club/agents';
import { clubAudit } from '@/lib/club/audit';
import { ensureClubWallet } from '@/lib/club/wallet';
import { getOrCreateClubSeed } from '@/lib/club/play';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  username: z.string().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/),
  email: z.string().email().max(120),
  password: z.string().min(8).max(100),
  displayName: z.string().max(60).optional(),
  country: z.string().length(2),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  agentCode: z.string().max(32).optional(),
  acceptTerms: z.literal(true)
});

export async function POST(req: Request) {
  try {
    await checkRateLimit(`club-register:${req.headers.get('x-forwarded-for') || 'local'}`, 8, 3600);
    const body = schema.parse(await readJson(req));
    const country = body.country.toUpperCase();
    assertCountryAllowed(country);
    const dob = new Date(`${body.dateOfBirth}T00:00:00.000Z`);
    if (Number.isNaN(dob.getTime())) throw new ApiError(422, 'تاريخ ميلاد غير صالح', 'BAD_DOB');
    assertAdult(dob);

    const username = body.username.toLowerCase();
    const email = body.email.toLowerCase();
    const exists = await prisma.clubAccount.findFirst({ where: { OR: [{ username }, { email }] } });
    if (exists) throw new ApiError(409, 'اسم المستخدم أو البريد مستخدم بالفعل / Already registered', 'CLUB_EXISTS');

    const agent = body.agentCode ? await findActiveAgent(body.agentCode) : null;
    if (body.agentCode && !agent) throw new ApiError(422, 'كود الوكيل غير صالح / Invalid agent code', 'BAD_AGENT');

    const account = await prisma.clubAccount.create({
      data: {
        username,
        email,
        passwordHash: await hashClubPassword(body.password),
        displayName: body.displayName?.trim() || username,
        country,
        dateOfBirth: dob,
        ageVerified: false,
        agentId: agent?.id ?? null
      }
    });
    await ensureClubWallet(account.id);
    await getOrCreateClubSeed(account.id);
    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: account.id,
      action: 'CLUB_ACCOUNT_REGISTERED',
      targetType: 'ClubAccount',
      targetId: account.id,
      meta: { country, agentCode: agent ? normalizeAgentCode(agent.code) : null }
    });
    await createClubSession(account, req);
    return ok({ account: { id: account.id, username: account.username, country: account.country } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
