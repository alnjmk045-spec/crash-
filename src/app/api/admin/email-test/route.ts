import { requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { sendEmail, emailConfigured, resetPasswordEmail } from '@/lib/email';
import { appUrl } from '@/lib/telegram';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ to: z.string().email().max(160) });

/**
 * Delivery probe for the outbound mailer.
 *
 * Support needs a way to answer "did the reset email actually go out?" without
 * digging through provider dashboards. This sends a real message and returns the
 * provider's own error string when it fails, which is what tells you whether the
 * sender domain still needs verifying.
 */
export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'settings.read');
    return ok({
      configured: emailConfigured(),
      provider: process.env.RESEND_API_KEY ? 'resend' : process.env.BREVO_API_KEY ? 'brevo' : null,
      from: process.env.EMAIL_FROM?.trim() || 'FORTRESS <onboarding@resend.dev>'
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'settings.write');
    const { to } = schema.parse(await readJson(req));

    if (!emailConfigured()) {
      return ok({ sent: false, reason: 'no provider configured' });
    }

    const mail = resetPasswordEmail({
      username: actor.username,
      link: appUrl('/reset-password'),
      minutes: 60
    });
    const res = await sendEmail(to, 'اختبار البريد — FORTRESS', mail.html, mail.text);
    return ok({ sent: res.delivered, provider: res.provider, error: res.error ?? null });
  } catch (e) {
    return handleError(e);
  }
}
