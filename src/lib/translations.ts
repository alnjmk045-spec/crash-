/**
 * FORTRESS TRANSLATOR.
 *
 * The compiled dictionary in src/lib/i18n.ts stays the source of truth and the
 * fallback. Overrides live in the Translation table: one row per key and
 * language, written from /admin/translations. Reading merges them so a missing
 * override can never blank a string.
 */
import { prisma } from './db';
import { dict, type Lang } from './i18n';

export const LANGS: Lang[] = ['ar', 'en'];

export function dictionaryKeys(): string[] {
  return Object.keys(dict.ar);
}

export function defaultFor(key: string, lang: Lang): string {
  const table = dict[lang] as Record<string, string>;
  return table[key] ?? (dict.ar as Record<string, string>)[key] ?? '';
}

export type Overrides = Record<string, Record<string, string>>;

export async function getOverrides(): Promise<Overrides> {
  const rows = await prisma.translation.findMany().catch(() => []);
  const out: Overrides = {};
  for (const row of rows) {
    out[row.key] = out[row.key] ?? {};
    out[row.key][row.lang] = row.value;
  }
  return out;
}

/** Merged strings for one language: overrides win, dictionary fills the rest. */
export async function getTranslations(lang: Lang): Promise<Record<string, string>> {
  const overrides = await getOverrides();
  const merged: Record<string, string> = { ...(dict[lang] as Record<string, string>) };
  for (const key of dictionaryKeys()) {
    const value = overrides[key]?.[lang];
    if (typeof value === 'string' && value.length > 0) merged[key] = value;
  }
  return merged;
}
