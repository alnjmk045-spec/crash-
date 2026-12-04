import { z } from 'zod';

export const APPLICATION_STATUSES = ['NEW', 'REVIEWING', 'SHORTLISTED', 'REJECTED', 'HIRED'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STATUS_LABEL_AR: Record<ApplicationStatus, string> = {
  NEW: 'جديد',
  REVIEWING: 'قيد المراجعة',
  SHORTLISTED: 'مرشّح',
  REJECTED: 'مرفوض',
  HIRED: 'تم التعيين'
};

/** Requirements are stored one per line. */
export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

export function isHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Arabic-Indic and Persian digits to ASCII, so "٢٥" and "٠١٠..." parse. */
export function normalizeDigits(s: string): string {
  return s
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseName(raw: string): Parsed<string> {
  const v = raw.trim().replace(/\s+/g, ' ');
  if (v.length < 2) return { ok: false, error: 'الاسم قصير. اكتب اسمك الكامل.' };
  if (v.length > 80) return { ok: false, error: 'الاسم طويل. اكتبه في 80 حرف أو أقل.' };
  if (/https?:\/\//i.test(v)) return { ok: false, error: 'اكتب اسمك فقط من غير روابط.' };
  return { ok: true, value: v };
}

export function parseAge(raw: string): Parsed<number> {
  const v = normalizeDigits(raw).trim();
  if (!/^\d{1,3}$/.test(v)) return { ok: false, error: 'اكتب السن كرقم فقط، مثال: 24' };
  const n = Number(v);
  if (n < 16) return { ok: false, error: 'لازم يكون سنك 16 سنة أو أكتر.' };
  if (n > 70) return { ok: false, error: 'السن اللي كتبته مش مظبوط. اكتبه تاني.' };
  return { ok: true, value: n };
}

/** Accepts local or international numbers: 8 to 15 digits, optional leading +. */
export function parsePhone(raw: string): Parsed<string> {
  const compact = normalizeDigits(raw).replace(/[\s().-]/g, '');
  if (!/^\+?\d{8,15}$/.test(compact)) {
    return { ok: false, error: 'رقم الموبايل مش مظبوط. اكتبه أرقام فقط، مثال: 01012345678 أو +201012345678' };
  }
  return { ok: true, value: compact };
}

export function parseExperience(raw: string): Parsed<string> {
  const v = raw.trim();
  if (v.length < 5) return { ok: false, error: 'اكتب نبذة قصيرة عن خبرتك (5 حروف على الأقل).' };
  if (v.length > 1500) return { ok: false, error: 'النبذة طويلة. اختصرها في 1500 حرف أو أقل.' };
  return { ok: true, value: v };
}

export function parseCvUrl(raw: string): Parsed<string> {
  const v = raw.trim();
  if (v.length > 500 || !isHttpUrl(v)) return { ok: false, error: 'ابعت رابط السيرة الذاتية يبدأ بـ http أو https، أو اضغط «تخطي».' };
  return { ok: true, value: v };
}

export const jobSchema = z.object({
  title: z.string().trim().min(2).max(100),
  department: z.string().trim().min(2).max(60),
  description: z.string().trim().min(5).max(1000),
  requirements: z.string().trim().max(2000).default(''),
  active: z.boolean().default(true)
});
