import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { createClubSession, verifyClubPassword } from '@/lib/club/auth';
import { clubAudit } from '@/lib/club/audit';
import { ensureClubWallet } from '@/lib/club/wallet';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  identifier: z.string().min(3).max(120),
  password: z.string().min(1).max(100)
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    await checkRateLimit(`club-login:${ip}`, 12, 900);
    const body = schema.parse(await readJson(req));
    const id = body.identifier.trim().toLowerCase();
    const account = await prisma.clubAccount.findFirst({
      where: { OR: [{ username: id }, { email: id }] }
    });
    if (!account || !(await verifyClubPassword(body.password, account.passwordHash))) {
      throw new ApiError(401, 'بيانات الدخول غير صحيحة / Invalid credentials', 'CLUB_BAD_LOGIN');
    }
    if (account.status !== 'ACTIVE') {
      throw new ApiError(403, 'الحساب موقوف / Account suspended', 'CLUB_SUSPENDED');
    }
    await ensureClubWallet(account.id);
    await prisma.clubAccount.update({ where: { id: account.id }, data: { lastLoginAt: new Date() } });
    await createClubSession(account, req);
    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: account.id,
      action: 'CLUB_LOGIN',
      targetType: 'ClubAccount',
      targetId: account.id
    });
    return ok({ account: { id: account.id, username: account.username, country: account.country } });
  } catch (e) {
    return handleError(e);
  }
}
