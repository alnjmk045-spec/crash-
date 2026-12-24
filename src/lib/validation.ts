import { z } from 'zod';

export const usernameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-zA-Z0-9_]+$/, 'اسم المستخدم: أحرف إنجليزية وأرقام و _ فقط');

export const registerSchema = z.object({
  email: z.string().email().max(160),
  username: usernameSchema,
  password: z.string().min(8).max(128),
  displayName: z.string().min(2).max(50),
  language: z.enum(['ar', 'en']).default('ar'),
  /**
   * Self-declared country (ISO 3166-1 alpha-2). Optional so older clients keep
   * working; when present it must be a real code, never free text.
   */
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'INVALID_COUNTRY')
    .optional(),
  /** Invite code or @username of the person who referred this signup. */
  ref: z.string().trim().max(40).optional(),
  /**
   * Date of birth, YYYY-MM-DD. Required: the 18+ rule is read from it, and the
   * server refuses the signup without it. Real day-checking happens in the
   * route, which owns the refusal message.
   */
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ الميلاد غير صحيح'),
  /**
   * The member ticked the 18+ confirmation. A literal true, so a request that
   * omits it or sends false is refused rather than defaulted.
   */
  confirmAdult: z.literal(true, { errorMap: () => ({ message: 'لازم تأكد أن عمرك 18 عامًا أو أكثر' }) })
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
  // 6-digit authenticator code or a backup code (only needed when 2FA is on).
  code: z.string().trim().max(32).optional()
});

export const videoCreateSchema = z.object({
  /** Short headline shown above the caption and on the share card. */
  title: z.string().trim().min(1).max(120).optional(),
  caption: z.string().min(1).max(600),
  /** Optional in-app button under the post (same rules as image posts). */
  ctaLabel: z.string().trim().max(30).optional(),
  ctaHref: z.string().trim().max(200).optional(),
  mediaKind: z.enum(['VIDEO', 'IMAGE']).default('VIDEO'),
  hashtags: z.array(z.string().regex(/^[\p{L}\p{N}_]{1,30}$/u)).max(10).default([]),
  visibility: z.enum(['PUBLIC', 'FOLLOWERS', 'PRIVATE']).default('PUBLIC'),
  provider: z.enum(['CLOUDINARY', 'MUX', 'EXTERNAL']).default('CLOUDINARY'),
  providerAssetId: z.string().max(200).optional(),
  playbackUrl: z.string().url().max(1000),
  thumbnailUrl: z.string().url().max(1000).optional(),
  durationSec: z.number().int().min(1).max(600),
  width: z.number().int().positive().max(10000).optional(),
  height: z.number().int().positive().max(10000).optional(),
  sizeBytes: z.number().int().positive().optional(),
  language: z.enum(['ar', 'en']).default('ar'),
  allowComments: z.boolean().default(true)
});

export const videoUpdateSchema = z.object({
  caption: z.string().min(1).max(600).optional(),
  hashtags: z.array(z.string().max(30)).max(10).optional(),
  visibility: z.enum(['PUBLIC', 'FOLLOWERS', 'PRIVATE']).optional(),
  allowComments: z.boolean().optional(),
  status: z.enum(['PUBLISHED', 'BLOCKED', 'REJECTED']).optional()
});

export const commentSchema = z.object({
  body: z.string().min(1).max(1000),
  parentId: z.string().cuid().optional()
});

export const viewSchema = z.object({
  watchedSeconds: z.number().int().min(0).max(3600)
});

export const reportSchema = z.object({
  targetType: z.enum(['VIDEO', 'COMMENT', 'USER', 'CAMPAIGN']),
  targetId: z.string().min(1).max(64),
  reason: z.enum(['spam', 'harassment', 'hate', 'violence', 'sexual', 'copyright', 'misinformation', 'other']),
  details: z.string().max(1000).optional()
});

export const campaignSchema = z.object({
  name: z.string().min(3).max(120),
  objective: z.enum(['AWARENESS', 'TRAFFIC', 'ENGAGEMENT', 'VIDEO_VIEWS']).default('AWARENESS'),
  placements: z.array(z.enum(['FEED', 'SHORTS', 'BANNER', 'GAME', 'CREATOR'])).min(1),
  budgetCents: z.number().int().min(1000).max(100_000_000),
  cpmCents: z.number().int().min(10).max(100_000).default(200),
  cpcCents: z.number().int().min(1).max(100_000).default(20),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  targetCountries: z.array(z.string().length(2)).max(50).default([]),
  targetLanguages: z.array(z.enum(['ar', 'en'])).max(2).default([]),
  companyName: z.string().min(2).max(120).optional()
});

export const creativeSchema = z.object({
  campaignId: z.string().cuid(),
  type: z.enum(['IMAGE', 'VIDEO', 'HTML']).default('IMAGE'),
  headline: z.string().min(2).max(90),
  body: z.string().max(200).optional(),
  mediaUrl: z.string().url(),
  thumbnailUrl: z.string().url().optional(),
  ctaText: z.string().max(30).default('Learn more'),
  ctaUrl: z.string().url()
});

export const gameSubmitSchema = z.object({
  token: z.string().min(10).max(100),
  /** Read only for game types that cannot be replayed on the server (never for ARCADE). */
  score: z.number().int().min(0).optional(),
  answers: z.array(z.unknown()).max(200).optional(),
  /** Arcade rounds: the input log the server replays to compute the score. */
  replay: z.unknown().optional(),
  /** Memory: the order the player picked cards, replayed against the server's deck. */
  flips: z.array(z.number().int()).max(400).optional(),
  /** Reaction: server-signed press results. */
  reactions: z.array(z.unknown()).max(12).optional()
});

export const ticketSchema = z.object({
  subject: z.string().min(3).max(120),
  category: z.enum(['general', 'account', 'content', 'ads', 'earnings', 'technical']).default('general'),
  body: z.string().min(5).max(2000)
});

export const staffCreateSchema = z.object({
  email: z.string().email(),
  username: usernameSchema,
  displayName: z.string().min(2).max(50),
  department: z.string().min(2).max(40),
  title: z.string().min(2).max(60),
  password: z.string().min(10).max(128)
});

export const payoutSchema = z.object({
  amountCents: z.number().int().min(100),
  method: z.enum(['vodafone_cash', 'instapay', 'bank_transfer', 'wise', 'paypal']).optional(),
  // Where the money should actually be sent: wallet number, IPA, IBAN or PayPal email.
  reference: z.string().trim().min(3, 'اكتب رقم/حساب الاستلام').max(120),
  note: z.string().max(300).optional()
});
