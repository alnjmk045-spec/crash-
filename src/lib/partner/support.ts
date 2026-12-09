import { prisma } from '../db';
import { ApiError } from '../http';

/**
 * The desk request that rides on the partner's existing message thread. There
 * is no second inbox: PartnerMessage stays the conversation, and this row adds
 * the subject, the category, the state and who is holding it.
 */

export const SUPPORT_CATEGORIES = [
  { id: 'account', ar: 'الحساب' },
  { id: 'commissions', ar: 'العمولات' },
  { id: 'payout', ar: 'الدفع' },
  { id: 'technical', ar: 'تقني' },
  { id: 'other', ar: 'أخرى' }
] as const;

export const SUPPORT_STATUSES = [
  { id: 'OPEN', ar: 'مفتوح' },
  { id: 'REVIEW', ar: 'قيد المراجعة' },
  { id: 'RESOLVED', ar: 'محلول' },
  { id: 'CLOSED', ar: 'مغلق' }
] as const;

export type SupportStatus = (typeof SUPPORT_STATUSES)[number]['id'];

const CATEGORY_IDS: string[] = SUPPORT_CATEGORIES.map((c) => c.id);
const STATUS_IDS: string[] = SUPPORT_STATUSES.map((s) => s.id);

export function cleanSubject(raw: string): string {
  const subject = raw.trim().replace(/\s+/g, ' ');
  if (subject.length < 4) throw new ApiError(400, 'اكتب موضوع واضح (4 حروف على الأقل).', 'SUBJECT_TOO_SHORT');
  if (subject.length > 120) throw new ApiError(400, 'الموضوع طويل (120 حرف كحد أقصى).', 'SUBJECT_TOO_LONG');
  return subject;
}

export function cleanCategory(raw: string): string {
  return CATEGORY_IDS.includes(raw) ? raw : 'other';
}

export function cleanStatus(raw: string): SupportStatus {
  if (!STATUS_IDS.includes(raw)) throw new ApiError(400, 'حالة غير معروفة.', 'BAD_STATUS');
  return raw as SupportStatus;
}

/**
 * Opens a request, or updates the one already open. A partner never ends up
 * with two threads: `reused` tells the screen to say so in plain words.
 */
export async function openSupport(input: {
  partnerId: string;
  subject: string;
  category: string;
}): Promise<{ reused: boolean; support: { subject: string; category: string; status: string } }> {
  const subject = cleanSubject(input.subject);
  const category = cleanCategory(input.category);

  const existing = await prisma.partnerSupport.findUnique({ where: { partnerId: input.partnerId } });
  if (existing) {
    // A closed request that gets a new message is reopened; a live one keeps its state.
    const status = existing.status === 'CLOSED' || existing.status === 'RESOLVED' ? 'OPEN' : existing.status;
    const row = await prisma.partnerSupport.update({
      where: { partnerId: input.partnerId },
      data: { subject, category, status },
      select: { subject: true, category: true, status: true }
    });
    return { reused: true, support: row };
  }

  const row = await prisma.partnerSupport.create({
    data: { partnerId: input.partnerId, subject, category },
    select: { subject: true, category: true, status: true }
  });
  return { reused: false, support: row };
}

export async function supportFor(partnerId: string) {
  return prisma.partnerSupport.findUnique({
    where: { partnerId },
    select: { subject: true, category: true, status: true, updatedAt: true, ownerId: true }
  });
}

/** Every request with its partner, for the desk's filter. */
export async function supportBoard() {
  const rows = await prisma.partnerSupport.findMany({
    orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    take: 200,
    select: {
      partnerId: true,
      subject: true,
      category: true,
      status: true,
      ownerId: true,
      updatedAt: true,
      partner: { select: { code: true, user: { select: { username: true } } } }
    }
  });
  const ownerIds = [...new Set(rows.map((r) => r.ownerId).filter((v): v is string => Boolean(v)))];
  const owners = ownerIds.length
    ? await prisma.user.findMany({ where: { id: { in: ownerIds } }, select: { id: true, username: true } })
    : [];
  const ownerName = new Map(owners.map((o) => [o.id, o.username]));

  return rows.map((r) => ({
    partnerId: r.partnerId,
    code: r.partner.code,
    username: r.partner.user.username,
    subject: r.subject,
    category: r.category,
    status: r.status,
    ownerId: r.ownerId,
    owner: r.ownerId ? (ownerName.get(r.ownerId) ?? null) : null,
    updatedAt: r.updatedAt
  }));
}

/** The desk moves a request along, and claims it by doing so. */
export async function setSupportStatus(input: { partnerId: string; status: string; actorId: string }) {
  const status = cleanStatus(input.status);
  const existing = await prisma.partnerSupport.findUnique({ where: { partnerId: input.partnerId } });
  if (!existing) throw new ApiError(404, 'مفيش طلب دعم للشريك ده.', 'SUPPORT_NOT_FOUND');
  return prisma.partnerSupport.update({
    where: { partnerId: input.partnerId },
    data: { status, ownerId: input.actorId },
    select: { status: true, ownerId: true }
  });
}
