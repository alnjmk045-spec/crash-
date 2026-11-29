import { prisma } from '@/lib/db';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { videoUpdateSchema } from '@/lib/validation';
import { videoInclude, decorateForViewer } from '@/lib/videos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

export async function GET(_req: Request, { params }: Params) {
  try {
    const viewer = await getCurrentUser();
    const video = await prisma.video.findUnique({ where: { id: params.id }, include: videoInclude });
    if (!video || video.status === 'DELETED') throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');
    if (video.visibility === 'PRIVATE' && video.authorId !== viewer?.id) {
      throw new ApiError(403, 'هذا الفيديو خاص', 'PRIVATE_VIDEO');
    }
    const [decorated] = await decorateForViewer([video], viewer?.id);
    return ok({ video: decorated });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const video = await prisma.video.findUnique({ where: { id: params.id } });
    if (!video || video.status === 'DELETED') throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');
    if (video.authorId !== user.id && !user.isRoot) throw new ApiError(403, 'لا تملك هذا الفيديو', 'FORBIDDEN');

    const body = videoUpdateSchema.parse(await readJson(req));
    if (body.status && !user.isRoot && user.role !== 'STAFF') {
      throw new ApiError(403, 'تغيير حالة الفيديو يتطلب صلاحية مراجعة', 'FORBIDDEN');
    }
    const updated = await prisma.video.update({
      where: { id: params.id },
      data: body,
      include: videoInclude
    });
    return ok({ video: (await decorateForViewer([updated], user.id))[0] });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const video = await prisma.video.findUnique({ where: { id: params.id } });
    if (!video || video.status === 'DELETED') throw new ApiError(404, 'الفيديو غير موجود', 'NOT_FOUND');
    if (video.authorId !== user.id && !user.isRoot) throw new ApiError(403, 'لا تملك هذا الفيديو', 'FORBIDDEN');
    // Soft delete keeps moderation history and ledger references intact.
    await prisma.video.update({ where: { id: params.id }, data: { status: 'DELETED', visibility: 'PRIVATE' } });
    return ok({ deleted: true });
  } catch (e) {
    return handleError(e);
  }
}
