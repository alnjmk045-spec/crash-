import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { emailConfigured } from '@/lib/email';
import { sendVerificationEmail } from '@/lib/email-verify';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function mask(e: string) {
  const [a, d] = e.split('@');
  return `${a.slice(0, 2)}***@${d}`;
}

export async function GET() {
  try {
    const u = await requireUser();
    const row = await prisma.user.findUniqueOrThrow({ where: { id: u.id }, select: { email: true, emailVerified: true } });
    return ok({ verified: row.emailVerified, email: mask(row.email), configured: emailConfigured() });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST() {
  try {
    const u = await requireUser();
    await checkRateLimit(`verify-email:${u.id}`, 3, 3600);
    await sendVerificationEmail(u.id);
    return ok({ sent: true });
  } catch (e) {
    return handleError(e);
  }
}
