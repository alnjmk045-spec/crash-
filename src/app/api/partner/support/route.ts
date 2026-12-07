import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { partnerForUser } from '@/lib/partners';
import { openSupport, supportFor, SUPPORT_CATEGORIES, SUPPORT_STATUSES } from '@/lib/partner/support';
import { sendFromPartner } from '@/lib/partner/messages';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  subject: z.string().trim().min(4).max(120),
  category: z.string().trim().max(20),
  body: z.string().trim().min(5).max(1000)
});

/** The partner's desk request, and the categories the screen offers. */
export async function GET() {
  try {
    const user = await requireUser();
    const partner = await partnerForUser(user.id);
    if (!partner) return ok({ support: null, categories: SUPPORT_CATEGORIES, statuses: SUPPORT_STATUSES });
    return ok({ support: await supportFor(partner.id), categories: SUPPORT_CATEGORIES, statuses: SUPPORT_STATUSES });
  } catch (e) {
    return handleError(e);
  }
}

/**
 * Opens a desk request. The message goes into the existing thread, and the
 * answer says whether that thread was already open so the screen can say so.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const partner = await partnerForUser(user.id);
    if (!partner) return fail(403, 'مفيش حساب شريك.', 'NOT_PARTNER');

    const body = schema.parse(await readJson(req));
    const { reused, support } = await openSupport({
      partnerId: partner.id,
      subject: body.subject,
      category: body.category
    });
    await sendFromPartner({ partnerId: partner.id, userId: user.id, body: body.body });

    return ok({ support, reused });
  } catch (e) {
    return handleError(e);
  }
}
