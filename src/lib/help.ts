import { z } from 'zod';
import { prisma } from './db';
import { ApiError } from './http';
import { slugify } from './community';

/**
 * Help Center knowledge base.
 *
 * Articles are written by staff (permission `help.manage`) and read by anyone.
 * Search is a scored keyword match over both languages: no external search
 * service, no invented results — an empty query returns the most read articles.
 */

export const HELP_CATEGORIES = [
  { key: 'getting-started', ar: 'البداية', en: 'Getting started', icon: '🚀' },
  { key: 'account', ar: 'الحساب والأمان', en: 'Account & security', icon: '🔐' },
  { key: 'points', ar: 'النقاط والمكافآت', en: 'Points & rewards', icon: '🪙' },
  { key: 'wallet', ar: 'المحفظة والسحب', en: 'Wallet & withdrawals', icon: '💳' },
  { key: 'games', ar: 'الألعاب والمسابقات', en: 'Games & contests', icon: '🎮' },
  { key: 'creators', ar: 'صناع المحتوى', en: 'Creators', icon: '🎬' },
  { key: 'community', ar: 'المجتمع', en: 'Community', icon: '👥' },
  { key: 'safety', ar: 'الأمان والإبلاغ', en: 'Safety & reporting', icon: '🛡️' },
  { key: 'support', ar: 'الدعم', en: 'Support', icon: '🎧' },
  { key: 'technical', ar: 'مشاكل تقنية', en: 'Technical', icon: '🛠️' }
] as const;

export type HelpCategoryKey = (typeof HELP_CATEGORIES)[number]['key'];

export const HELP_CATEGORY_KEYS = HELP_CATEGORIES.map((c) => c.key) as unknown as [HelpCategoryKey, ...HelpCategoryKey[]];

export function categoryLabel(key: string, lang: 'ar' | 'en'): string {
  const c = HELP_CATEGORIES.find((x) => x.key === key);
  if (!c) return key;
  return lang === 'ar' ? c.ar : c.en;
}

export const ARTICLE_TITLE_MAX = 160;
export const ARTICLE_BODY_MAX = 20000;

export const articleSchema = z.object({
  category: z.enum(HELP_CATEGORY_KEYS),
  titleAr: z.string().trim().min(3).max(ARTICLE_TITLE_MAX),
  titleEn: z.string().trim().min(3).max(ARTICLE_TITLE_MAX),
  bodyAr: z.string().trim().min(10).max(ARTICLE_BODY_MAX),
  bodyEn: z.string().trim().min(10).max(ARTICLE_BODY_MAX),
  tags: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED']).optional()
});

export const articlePatchSchema = articleSchema.partial();

export const feedbackSchema = z.object({ helpful: z.boolean() });

/** Article slug from the English title, with a stable suffix when it is not latin. */
export function articleSlug(titleEn: string, titleAr: string, suffix: string): string {
  const base = slugify(titleEn) || slugify(titleAr);
  return base ? `${base}-${suffix}` : `article-${suffix}`;
}

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'this', 'that', 'how', 'what', 'why', 'are', 'can', 'you', 'your',
  'my', 'me', 'we', 'our', 'it', 'is', 'of', 'to', 'in', 'on', 'at', 'do', 'does', 'should', 'i',
  'من', 'في', 'على', 'عن', 'الى', 'إلى', 'هو', 'هي', 'انا', 'أنا', 'كيف', 'ايه', 'إيه', 'ازاي', 'إزاي', 'هل'
]);

export function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .split(/[^\p{L}\p{N}_]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP.has(t))
    .slice(0, 12);
}

export type ScorableArticle = {
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  tags: string[];
  views: number;
  helpful: number;
  notHelpful: number;
};

/**
 * Keyword score for one article. Title and tag hits count for more than body
 * hits, and a widely-read article breaks ties. Deterministic, unit-tested.
 */
export function scoreArticle(query: string, a: ScorableArticle): number {
  const tokens = tokenize(query);
  if (tokens.length === 0) return 0;
  const title = `${a.titleAr} ${a.titleEn}`.toLowerCase();
  const tags = a.tags.join(' ').toLowerCase();
  const body = `${a.bodyAr} ${a.bodyEn}`.toLowerCase();

  let score = 0;
  for (const t of tokens) {
    if (title.includes(t)) score += 6;
    if (tags.includes(t)) score += 4;
    if (body.includes(t)) score += 1;
  }
  if (score === 0) return 0;
  // Quality nudge: mostly-helpful articles rank slightly higher, but never above a real keyword match.
  const votes = a.helpful + a.notHelpful;
  const quality = votes === 0 ? 0 : (a.helpful / votes) * 0.9;
  return score + quality + Math.min(a.views / 1000, 1);
}

export async function searchArticles(args: { q?: string; category?: string; lang?: 'ar' | 'en'; take?: number }) {
  const take = Math.min(Math.max(args.take ?? 20, 1), 50);
  const where: { status: string; category?: string } = { status: 'PUBLISHED' };
  if (args.category) where.category = args.category;

  const q = (args.q || '').trim();
  if (!q) {
    return prisma.helpArticle.findMany({ where, orderBy: [{ views: 'desc' }, { updatedAt: 'desc' }], take });
  }

  // Bounded candidate set, then scored in memory: the knowledge base is small
  // (hundreds of rows at most) and this keeps ranking logic testable.
  const candidates = await prisma.helpArticle.findMany({ where, take: 300, orderBy: { updatedAt: 'desc' } });
  return candidates
    .map((a) => ({ a, score: scoreArticle(q, a) }))
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, take)
    .map((x) => x.a);
}

/** Published article by slug; counts the view unless `count` is false. */
export async function getArticleBySlug(slug: string, opts?: { count?: boolean }) {
  const article = await prisma.helpArticle.findUnique({ where: { slug } });
  if (!article || article.status !== 'PUBLISHED') return null;
  if (opts?.count === false) return article;
  return prisma.helpArticle.update({ where: { id: article.id }, data: { views: { increment: 1 } } });
}

/** One vote per member per article; changing the vote moves both counters. */
export async function recordArticleVote(articleId: string, userId: string, helpful: boolean) {
  const article = await prisma.helpArticle.findUnique({ where: { id: articleId }, select: { id: true, status: true } });
  if (!article || article.status !== 'PUBLISHED') throw new ApiError(404, 'المقال غير موجود / Article not found', 'ARTICLE_NOT_FOUND');

  const existing = await prisma.helpArticleVote.findUnique({ where: { articleId_userId: { articleId, userId } } });
  if (existing && existing.helpful === helpful) return { voted: helpful, changed: false };

  await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.helpArticleVote.update({ where: { id: existing.id }, data: { helpful } });
      await tx.helpArticle.update({
        where: { id: articleId },
        data: existing.helpful
          ? { helpful: { decrement: 1 }, notHelpful: { increment: 1 } }
          : { helpful: { increment: 1 }, notHelpful: { decrement: 1 } }
      });
    } else {
      await tx.helpArticleVote.create({ data: { articleId, userId, helpful } });
      await tx.helpArticle.update({
        where: { id: articleId },
        data: helpful ? { helpful: { increment: 1 } } : { notHelpful: { increment: 1 } }
      });
    }
  });
  return { voted: helpful, changed: true };
}

export async function categoryCounts() {
  const rows = await prisma.helpArticle.groupBy({ by: ['category'], where: { status: 'PUBLISHED' }, _count: { _all: true } });
  return rows.map((r) => ({ category: r.category, count: r._count._all }));
}
