import { requireUser } from '@/lib/auth';
import { ok, handleError } from '@/lib/http';
import { revokeSession } from '@/lib/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    return ok(await revokeSession(user.id, params.id));
  } catch (e) {
    return handleError(e);
  }
}
