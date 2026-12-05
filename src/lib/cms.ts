/**
 * FORTRESS CMS content blocks.
 *
 * Blocks live in the Setting table under one key, so there is no new table and
 * no migration. Each block has an Arabic and an English value and a key that
 * the site reads by. The defaults below are the strings the site uses today;
 * an override replaces one without touching code.
 *
 * Reading side (for the layout provider): `getContentBlocks()` returns the
 * merged map, `block('hero.title')` returns one value for a language.
 */
import { prisma } from './db';

export type ContentBlock = { key: string; ar: string; en: string; note?: string };
export type Lang = 'ar' | 'en';

export const CONTENT_KEY = 'cms.blocks';

/** The blocks the site actually renders today. */
export const DEFAULT_BLOCKS: ContentBlock[] = [
  { key: 'brand.tagline', ar: 'منصة اجتماعية وترفيهية وإعلانية', en: 'A social, entertainment and advertising platform', note: 'تحت اسم FORTRESS في الواجهة' },
  { key: 'home.hero.title', ar: 'فورتريس — شغلك وأرباحك في مكان واحد', en: 'Fortress — your work and earnings in one place', note: 'أول عنوان في الصفحة الرئيسية' },
  { key: 'home.hero.subtitle', ar: 'شورتس، ألعاب، مهام، ومكافآت حقيقية', en: 'Shorts, games, tasks and real rewards', note: 'تحت العنوان الرئيسي' },
  { key: 'home.announcement', ar: '', en: '', note: 'شريط إعلان أعلى الصفحة الرئيسية — سيبه فاضي لو مفيش إعلان' },
  { key: 'footer.note', ar: 'كل الحقوق محفوظة', en: 'All rights reserved', note: 'آخر سطر في الفوتر' },
  { key: 'support.intro', ar: 'ابعتلنا وهنرد عليك في أقرب وقت', en: 'Send us a message and we will reply as soon as we can', note: 'أول سطر في صفحة الدعم' }
];

export type BlocksMap = Record<string, { ar: string; en: string }>;

function merge(overrides: unknown): BlocksMap {
  const map: BlocksMap = {};
  for (const b of DEFAULT_BLOCKS) map[b.key] = { ar: b.ar, en: b.en };
  if (Array.isArray(overrides)) {
    for (const row of overrides) {
      if (!row || typeof row !== 'object') continue;
      const r = row as { key?: unknown; ar?: unknown; en?: unknown };
      if (typeof r.key !== 'string' || !(r.key in map)) continue;
      map[r.key] = {
        ar: typeof r.ar === 'string' ? r.ar : map[r.key].ar,
        en: typeof r.en === 'string' ? r.en : map[r.key].en
      };
    }
  }
  return map;
}

export async function getContentBlocks(): Promise<BlocksMap> {
  const row = await prisma.setting.findUnique({ where: { key: CONTENT_KEY } }).catch(() => null);
  return merge(row?.value ?? null);
}

/** One block for one language, falling back to Arabic, then to the default. */
export async function block(key: string, lang: Lang = 'ar'): Promise<string> {
  const map = await getContentBlocks();
  const entry = map[key];
  if (!entry) return '';
  return entry[lang] || entry.ar || '';
}
