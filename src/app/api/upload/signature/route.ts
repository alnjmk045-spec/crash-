import { requireUser } from '@/lib/auth';
import { ok, handleError, ApiError } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { getSettings } from '@/lib/settings';
import { cloudinarySignature } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Issues a short-lived signed Cloudinary upload payload.
 * The API secret never leaves the server; only the signature is returned.
 */
export async function POST() {
  try {
    const user = await requireUser();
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
