import { headers } from 'next/headers';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import { resolveVariant } from '@/lib/app-variant';

/**
 * User-generated content (UGC) terms.
 *
 * Google Play's UGC policy requires that people accept the content rules before
 * they post, that content can be reported, and that users can be blocked. The
 * report and block paths already exist (/api/messages/<user>/report,
 * /api/messages/<user>/block, ReportButton). This module adds the acceptance
 * gate, and it is enforced in the API, not only in the UI.
 *
 * The gate is switched on for the Play build only, so the website keeps the
 * flow it has today. Moving the website onto it later is a one-line change:
 * drop the variant check in isUgcGateActive().
 */
export { UGC_TERMS_AR, UGC_TERMS_EN, UGC_TERMS_VERSION } from '@/lib/ugc-terms-text';
import { UGC_TERMS_VERSION } from '@/lib/ugc-terms-text';

/** True when this request is served to the Play build. */
export function isUgcGateActive(): boolean {
  try {
    return resolveVariant(headers()) === 'play';
  } catch {
    return false;
  }
}

/**
 * Call right after requireUser() in any route that creates public content.
 * No-op on the website; on the Play build it refuses until the member accepted.
 */
export async function assertUgcTerms(userId: string): Promise<void> {
  if (!isUgcGateActive()) return;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { ugcTermsAcceptedAt: true } });
  if (!user?.ugcTermsAcceptedAt) {
    throw new ApiError(403, 'لازم توافق على قواعد المحتوى الأول — Rules must be accepted first', 'UGC_TERMS_REQUIRED');
  }
}

export async function ugcTermsStatus(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { ugcTermsAcceptedAt: true } });
  return {
    active: isUgcGateActive(),
    accepted: Boolean(user?.ugcTermsAcceptedAt),
    acceptedAt: user?.ugcTermsAcceptedAt ?? null,
    version: UGC_TERMS_VERSION
  };
}

export async function acceptUgcTerms(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { ugcTermsAcceptedAt: true } });
  if (user?.ugcTermsAcceptedAt) return user.ugcTermsAcceptedAt;
  const now = new Date();
  await prisma.user.update({ where: { id: userId }, data: { ugcTermsAcceptedAt: now } });
  return now;
}
