import { prisma } from '@/lib/db';
import { ApiError, handleError, ok } from '@/lib/http';
import { requireClubAccount } from '@/lib/club/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Identity documents are off.
 *
 * The club holds no real money, so no document is needed to play. What the
 * upload used to do was store a member's real ID card as base64 in Postgres,
 * with no route anywhere that could display it or delete it: it could go in and
 * never come out, and nobody could review or erase it. Uploads are refused
 * here, before anything is parsed or stored, so a stale page cannot post one
 * either. Documents already in the table are left exactly as they are; the list
 * below still shows a member what is on file, without the image.
 */

export async function GET() {
  try {
    const account = await requireClubAccount();
    const documents = await prisma.clubKycDocument.findMany({
      where: { accountId: account.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, kind: true, fileName: true, mimeType: true, sizeBytes: true, status: true, note: true, createdAt: true }
    });
    return ok({ kycStatus: account.kycStatus, documents, uploadsOpen: false });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST() {
  try {
    // Signed-in only, so an anonymous caller learns nothing either way.
    await requireClubAccount();
    throw new ApiError(
      403,
      'النادي لا يستقبل مستندات هوية. لا حاجة لرفع أي صورة للعب.',
      'KYC_UPLOAD_DISABLED'
    );
  } catch (e) {
    return handleError(e);
  }
}
