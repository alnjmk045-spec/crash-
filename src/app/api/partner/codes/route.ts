import { z } from 'zod';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { partnerForUser } from '@/lib/partners';
import { createInviteCode, disableInviteCode, listInviteCodes } from '@/lib/partner/codes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  code: z.string().trim().min(1).max(40),
  label: z.string().trim().max(60).optional()
});

const deleteSchema = z.object({ id: z.string().trim().min(1) });

/** The caller's invite codes, with a click count each. */
export async function GET() {
  try {
    const user = await requireUser();
    const partner = await partnerForUser(user.id);
    if (!partner) return ok({ items: [] });
    return ok({ items: await listInviteCodes(partner.id) });
  } catch (e) {
    return handleError(e);
  }
}

/** Creates an invite code for the caller's partner account. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const partner = await partnerForUser(user.id);
    if (!partner || partner.status !== 'ACTIVE') {
      throw new ApiError(403, 'لازم يكون حسابك شريك نشط عشان تعمل أكواد.', 'NOT_ACTIVE_PARTNER');
    }
    const body = createSchema.parse(await readJson(req));
    const row = await createInviteCode(partner.id, body.code, body.label);
    return ok({ id: row.id, code: row.code, label: row.label, active: row.active }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

/** Turns one of the caller's codes off. */
export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const partner = await partnerForUser(user.id);
    if (!partner) throw new ApiError(403, 'مفيش حساب شريك.', 'NOT_PARTNER');
    const body = deleteSchema.parse(await readJson(req));
    const row = await disableInviteCode(partner.id, body.id);
    return ok({ id: row.id, active: row.active });
  } catch (e) {
    return handleError(e);
  }
}
