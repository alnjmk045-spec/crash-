import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { deletePostComment, isStaffModerator } from '@/lib/community';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const staff = await isStaffModerator(user.id);
    return ok(await deletePostComment(params.id, { id: user.id, isStaffModerator: staff }));
  } catch (e) {
    return handleError(e);
  }
}
