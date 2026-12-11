import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, ApiError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getSettings } from '@/lib/settings';
import { cloudinaryMediaSignature, cloudinarySignature, type MediaPurpose } from '@/lib/storage';
import { assertUgcTerms } from '@/lib/ugc-terms';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Issues a short-lived signed Cloudinary upload payload.
 * The API secret never leaves the server; only the signature is returned.
 */
const MEDIA_PURPOSES: MediaPurpose[] = ['offer-image', 'chat-image', 'chat-audio', 'chat-video', 'post-thumb'];

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    // Google Play build: content rules must be accepted before posting.
    await assertUgcTerms(user.id);

    let purpose = 'video';
    try {
      const b = (await readJson(req)) as { purpose?: unknown } | null;
      if (b && typeof b.purpose === 'string') purpose = b.purpose;
    } catch {
      /* empty body = legacy video upload */
    }

    // Media purposes other than video have their own permission rules.
    if (MEDIA_PURPOSES.includes(purpose as MediaPurpose)) {
      const p = purpose as MediaPurpose;
      if (p === 'offer-image') {
        await requirePermission(user, 'games.manage');
      }
      await checkRateLimit(`signature:${p}:${user.id}`, 30, 3600);
      const sig = cloudinaryMediaSignature(p, user.id);
      if (!sig) {
        throw new ApiError(503, 'الرفع المباشر غير متاح حاليًا', 'STORAGE_NOT_CONFIGURED');
      }
      return ok({ upload: sig });
    }

    await checkRateLimit(`signature:${user.id}`, 20, 3600);

    const settings = await getSettings();
    if (!settings.uploadsEnabled) {
      throw new ApiError(403, 'رفع الفيديوهات متوقف حاليًا', 'UPLOADS_DISABLED');
    }

    const sig = cloudinarySignature(user.id);
    if (!sig) {
      throw new ApiError(
        503,
        'الرفع المباشر غير متاح حاليًا. جرّب نشر فيديوك برابط مباشر — النتيجة واحدة.',
        'STORAGE_NOT_CONFIGURED'
      );
    }

    return ok({ upload: sig });
  } catch (e) {
    return handleError(e);
  }
}
