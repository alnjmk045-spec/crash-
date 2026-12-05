import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireClubAccount } from '@/lib/club/auth';
import { clubAudit } from '@/lib/club/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 2 MB of base64 is roughly 1.5 MB of file — enough for a phone photo. */
const MAX_BASE64 = 2_000_000;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const schema = z.object({
  kind: z.enum(['ID', 'PASSPORT', 'PROOF_OF_ADDRESS', 'SELFIE']).default('ID'),
  fileName: z.string().min(1).max(160),
  mimeType: z.string().min(3).max(80),
  data: z.string().min(32).max(MAX_BASE64)
});

export async function GET() {
  try {
    const account = await requireClubAccount();
    const documents = await prisma.clubKycDocument.findMany({
      where: { accountId: account.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, kind: true, fileName: true, mimeType: true, sizeBytes: true, status: true, note: true, createdAt: true }
    });
    return ok({ kycStatus: account.kycStatus, documents });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const account = await requireClubAccount();
    await checkRateLimit(`club-kyc:${account.id}`, 5, 86400);
    const body = schema.parse(await readJson(req));

    if (!ALLOWED.includes(body.mimeType)) {
      throw new ApiError(422, 'نوع الملف غير مدعوم / Unsupported file type', 'BAD_FILE_TYPE', { allowed: ALLOWED });
    }
    // The data must be real base64 and must decode to the declared type family.
    const base64 = body.data.includes(',') ? body.data.slice(body.data.indexOf(',') + 1) : body.data;
    const bytes = Buffer.from(base64, 'base64');
    if (bytes.length === 0 || bytes.length > 1_500_000) {
      throw new ApiError(422, 'حجم الملف غير مقبول / File size not accepted', 'BAD_FILE_SIZE', { bytes: bytes.length });
    }
    if (body.mimeType === 'application/pdf' && bytes.subarray(0, 4).toString() !== '%PDF') {
      throw new ApiError(422, 'الملف ليس PDF صالحًا / Not a valid PDF', 'BAD_FILE_CONTENT');
    }
    if (body.mimeType.startsWith('image/')) {
      const sig = bytes.subarray(0, 4).toString('hex');
      const isJpeg = sig.startsWith('ffd8ff');
      const isPng = sig === '89504e47';
      const isWebp = bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
      if (!isJpeg && !isPng && !isWebp) {
        throw new ApiError(422, 'الصورة غير صالحة / Not a valid image', 'BAD_FILE_CONTENT');
      }
    }

    const doc = await prisma.clubKycDocument.create({
      data: {
        accountId: account.id,
        kind: body.kind,
        fileName: body.fileName.slice(0, 160),
        mimeType: body.mimeType,
        sizeBytes: bytes.length,
        data: base64
      },
      select: { id: true, kind: true, fileName: true, sizeBytes: true, status: true, createdAt: true }
    });

    if (account.kycStatus === 'NONE') {
      await prisma.clubAccount.update({ where: { id: account.id }, data: { kycStatus: 'PENDING' } });
    }

    await clubAudit(prisma, {
      actorType: 'ACCOUNT',
      actorId: account.id,
      action: 'CLUB_KYC_UPLOADED',
      targetType: 'ClubKycDocument',
      targetId: doc.id,
      meta: { kind: body.kind, sizeBytes: bytes.length }
    });

    return ok({ document: doc, kycStatus: account.kycStatus === 'NONE' ? 'PENDING' : account.kycStatus }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
