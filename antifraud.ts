import { createHmac } from 'crypto';

/** Minimum seconds watched before a view can count as "qualified". */
export const QUALIFIED_VIEW_SECONDS = 3;
/** A viewer can generate at most one counted view per video per bucket. */
export const VIEW_BUCKET_HOURS = 6;

export function hashIp(ip: string): string {
  const secret = process.env.AUTH_SECRET || 'dev-secret';
  return createHmac('sha256', secret).update(ip).digest('hex').slice(0, 32);
}

export function viewerKey(userId: string | null | undefined, ip: string, userAgent: string): string {
  if (userId) return `u:${userId}`;
  return `a:${hashIp(`${ip}|${userAgent}`)}`;
}

export function bucketFor(date: Date, hours = VIEW_BUCKET_HOURS): string {
  const ms = hours * 3600 * 1000;
  return new Date(Math.floor(date.getTime() / ms) * ms).toISOString();
}

/**
 * A view is qualified when:
 *  - watchedSeconds >= threshold
 *  - the video author is not the viewer (self-views never count)
 *  - a user agent is present (blocks naive scripted traffic)
 */
export function isQualifiedView(args: {
  watchedSeconds: number;
  viewerId?: string | null;
  authorId: string;
  userAgent?: string | null;
}): boolean {
  if (args.watchedSeconds < QUALIFIED_VIEW_SECONDS) return false;
  if (!args.userAgent || args.userAgent.length < 8) return false;
  if (args.viewerId && args.viewerId === args.authorId) return false;
  return true;
}

/** Detects obvious view farming: many views from one IP hash in a short window. */
export function looksLikeViewFarming(viewsFromIpLastMinute: number, threshold = 40): boolean {
  return viewsFromIpLastMinute > threshold;
}

export type GameValidationInput = {
  startedAt: Date;
  submittedAt: Date;
  expiresAt: Date;
  score: number;
  maxScore: number;
  minDurationMs: number;
  alreadySubmitted: boolean;
};

export type GameValidationResult = { ok: true } | { ok: false; code: string; message: string };

/**
 * Server-side game validation. The client never decides the score.
 * Rejects: re-submission, expired sessions, impossible speed, out-of-range scores.
 */
export function validateGameSubmission(input: GameValidationInput): GameValidationResult {
  if (input.alreadySubmitted) {
    return { ok: false, code: 'ALREADY_SUBMITTED', message: 'تم إرسال نتيجة هذه الجلسة بالفعل' };
  }
  if (input.submittedAt > input.expiresAt) {
    return { ok: false, code: 'SESSION_EXPIRED', message: 'انتهت صلاحية جلسة اللعبة' };
  }
  const elapsed = input.submittedAt.getTime() - input.startedAt.getTime();
  if (elapsed < input.minDurationMs) {
    return { ok: false, code: 'TOO_FAST', message: 'زمن الجلسة غير منطقي — تم رفض النتيجة' };
  }
  if (!Number.isInteger(input.score) || input.score < 0 || input.score > input.maxScore) {
    return { ok: false, code: 'BAD_SCORE', message: 'النتيجة خارج النطاق المسموح' };
  }
  return { ok: true };
}

/** Daily points cap for games prevents farming. */
export function gamePointsForScore(score: number, maxScore: number, base: number, cap: number): number {
  if (maxScore <= 0) return 0;
  const ratio = Math.max(0, Math.min(1, score / maxScore));
  return Math.min(cap, Math.round(base * ratio));
}
