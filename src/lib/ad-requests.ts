import { z } from 'zod';
import { prisma } from './db';

/** Sponsored ads submitted by outside businesses (no account needed). */

const httpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^https?:\/\//i.test(v), 'اللينك لازم يبدأ بـ http أو https');

export const adRequestSchema = z.object({
  business: z.string().trim().min(2, 'اسم النشاط قصير جدًا').max(80),
  contactName: z.string().trim().min(2, 'اكتب اسمك').max(60),
  contactPhone: z
    .string()
    .trim()
    .min(8, 'رقم التليفون غلط')
    .max(20)
    .refine((v) => /^[+0-9\s-]{8,20}$/.test(v), 'رقم التليفون غلط'),
  contactEmail: z.string().trim().email('البريد غلط').max(120).optional().or(z.literal('')),
  title: z.string().trim().min(4, 'العنوان قصير').max(70),
  body: z.string().trim().min(10, 'الوصف قصير').max(400),
  imageUrl: httpUrl.optional().or(z.literal('')),
  linkUrl: httpUrl,
  budgetEgp: z.coerce.number().int().min(50, 'أقل ميزانية ٥٠ جنيه').max(100000),
  days: z.coerce.number().int().min(1).max(90)
});

export type AdRequestInput = z.infer<typeof adRequestSchema>;

export const AD_STATUS_AR: Record<string, string> = {
  PENDING: 'قيد المراجعة',
  APPROVED: 'مقبول — بانتظار الدفع',
  REJECTED: 'مرفوض',
  PAID: 'مدفوع — شغال',
  ENDED: 'منتهي'
};

/** The ad to show right now: paid, not expired. Rotates so one advertiser is not the only one seen. */
export async function liveAd() {
  const now = new Date();
  const rows = await prisma.adRequest.findMany({
    where: { status: 'PAID', paidAt: { not: null } },
    orderBy: { paidAt: 'desc' },
    take: 8
  });
  const live = rows.filter((r) => r.paidAt && now.getTime() - r.paidAt.getTime() < r.days * 86400000);
  if (live.length === 0) return null;
  const pick = live[Math.floor(Math.random() * live.length)];
  await prisma.adRequest.update({ where: { id: pick.id }, data: { views: { increment: 1 } } }).catch(() => null);
  return pick;
}
