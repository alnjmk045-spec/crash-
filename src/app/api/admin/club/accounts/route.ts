import { randomBytes } from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { clubAudit } from '@/lib/club/audit';
import { hashClubPassword } from '@/lib/club/auth';
import { assertAdult, assertCountryAllowed } from '@/lib/club/compliance';
import { getOrCreateClubSeed } from '@/lib/club/play';
import { ensureClubWallet } from '@/lib/club/wallet';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'CLOSED']).optional(),
  kycStatus: z.enum(['NONE', 'PENDING', 'VERIFIED', 'REJECTED']).optional(),
  note: z.string().trim().max(300).optional()
});

export async function GET(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.read');
    const q = new URL(req.url).searchParams.get('q')?.trim();
    const rows = await prisma.clubAccount.findMany({
      where: q
        ? { OR: [{ username: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] }
        : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        username: true,
        email: true,
        country: true,
        currency: true,
        status: true,
        kycStatus: true,
        agentId: true,
        createdAt: true,
        lastLoginAt: true,
        wallet: { select: { balance: true, locked: true } }
      }
    });
    return ok({ accounts: rows });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.write');
    const body = patchSchema.parse(await readJson(req));
    const data: Record<string, unknown> = {};
    if (body.status) data.status = body.status;
    if (body.kycStatus) data.kycStatus = body.kycStatus;
    const account = await prisma.clubAccount.update({ where: { id: body.id }, data });
    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'CLUB_ACCOUNT_REVIEWED',
      targetType: 'ClubAccount',
      targetId: account.id,
      meta: { status: account.status, kycStatus: account.kycStatus, note: body.note ?? null }
    });
    return ok({ account: { id: account.id, status: account.status, kycStatus: account.kycStatus } });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Staff create a Club account.
 *
 * This exists so the owner can make himself a test account without a second
 * person and without the player-facing signup: same table, same hashing, same
 * fairness seed and same wallet as a normal registration, plus an audit row
 * naming the staff member who made it. No balance is granted here; chips are a
 * separate, separately audited credit.
 */
const createSchema = z.object({
  username: z.string().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/),
  email: z.string().email().max(120),
  displayName: z.string().max(60).optional(),
  country: z.string().length(2).default('EG'),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default('1990-01-01'),
  /** Optional: left blank, the server generates one and returns it once. */
  password: z.string().min(8).max(100).optional()
});

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.write');
    const body = createSchema.parse(await readJson(req));

    const country = body.country.toUpperCase();
    assertCountryAllowed(country);
    const dob = new Date(`${body.dateOfBirth}T00:00:00.000Z`);
    if (Number.isNaN(dob.getTime())) throw new ApiError(422, 'تاريخ ميلاد غير صالح', 'BAD_DOB');
    assertAdult(dob);

    const username = body.username.toLowerCase();
    const email = body.email.toLowerCase();
    const exists = await prisma.clubAccount.findFirst({ where: { OR: [{ username }, { email }] } });
    if (exists) throw new ApiError(409, 'اسم المستخدم أو البريد مستخدم بالفعل / Already registered', 'CLUB_EXISTS');

    const generated = body.password ? null : randomBytes(9).toString('base64url');
    const password = body.password ?? (generated as string);

    const account = await prisma.clubAccount.create({
      data: {
        username,
        email,
        passwordHash: await hashClubPassword(password),
        displayName: body.displayName?.trim() || username,
        country,
        dateOfBirth: dob,
        ageVerified: true
      }
    });
    await ensureClubWallet(account.id);
    await getOrCreateClubSeed(account.id);
    await clubAudit(prisma, {
      actorType: 'ADMIN',
      actorId: actor.id,
      action: 'CLUB_ACCOUNT_CREATED_BY_ADMIN',
      targetType: 'ClubAccount',
      targetId: account.id,
      meta: { username: account.username, country: account.country, generatedPassword: Boolean(generated) }
    });

    // The generated password is shown once, here, and never stored in the clear.
    return ok({
      account: { id: account.id, username: account.username, email: account.email, country: account.country },
      password: generated
    });
  } catch (e) {
    return handleError(e);
  }
}
