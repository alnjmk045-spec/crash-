/**
 * Who ORACLE is talking to, and what that audience is allowed to reach.
 *
 * The audience is derived from the signed-in account, never from what the
 * browser asks for: a staff member cannot open the management assistant by
 * posting `audience: "MANAGEMENT"`.
 */

import type { User } from '@prisma/client';
import { ApiError } from '@/lib/http';
import { hasPermission, permissionsFor, type Permission } from '@/lib/rbac';
import type { OracleAudience, OracleCapability, OracleViewerBrief } from './types';

export type AudienceGate = 'member' | 'staff' | 'root' | Permission;

export type AudienceDef = {
  key: OracleAudience;
  ar: string;
  en: string;
  blurb: string;
  gate: AudienceGate;
  /** Plain-language description of the data the assistant may use. */
  dataScope: string;
  /** How it should talk to this audience. */
  tone: string;
};

export const AUDIENCES: AudienceDef[] = [
  {
    key: 'MEMBER',
    ar: 'مساعد الأعضاء',
    en: 'Member assistant',
    blurb: 'أسئلة الأعضاء عن النقاط والـ VIP والمحفظة والألعاب ونشر الفيديو، مع تحويل لمختص عند الحاجة',
    gate: 'member',
    dataScope: 'أرقام عامة عن المنصة + بيانات صاحب المحادثة نفسه فقط (رصيده ومستواه)',
    tone: 'مصري بسيط، ودود، مختصر، من غير مصطلحات إدارة'
  },
  {
    key: 'STAFF',
    ar: 'مساعد الموظفين',
    en: 'Staff assistant',
    blurb: 'شرح الخدمات وإجراءات الدعم وتلخيص المحادثات وتصنيف الشكاوى واقتراح خطوات الحل',
    gate: 'staff',
    dataScope: 'إحصاءات التشغيل (تذاكر، بلاغات، محتوى) بدون أي مبالغ مالية أو بيانات دفع',
    tone: 'مهني ومباشر، خطوات مرقّمة، وروابط للأقسام'
  },
  {
    key: 'SUPERVISOR',
    ar: 'مساعد المشرفين',
    en: 'Supervisor assistant',
    blurb: 'تحليل البلاغات وتوزيع المهام وتحليل الأداء ومشاكل التشغيل، مع اقتراحات تحتاج موافقة',
    gate: 'supervisor.read',
    dataScope: 'إحصاءات الفرق والتذاكر والبلاغات وتقييمات الدعم بدون تعديل أي بيانات',
    tone: 'تحليلي ومختصر، مع أرقام ومصادرها'
  },
  {
    key: 'MANAGEMENT',
    ar: 'مساعد الإدارة العليا',
    en: 'Management assistant',
    blurb: 'تحليل شامل: الإيرادات والمخاطر والتقارير التنفيذية، وكل اقتراح تنفيذي يتحول لطلب موافقة',
    gate: 'root',
    dataScope: 'كل إحصاءات المنصة، والمبالغ تُعرض كإجماليات فقط',
    tone: 'تنفيذي، أرقام أولًا، وقرار واضح في الآخر'
  }
];

export function audienceDef(key: OracleAudience): AudienceDef {
  const found = AUDIENCES.find((a) => a.key === key);
  if (!found) throw new ApiError(400, 'نوع مستخدم غير معروف / Unknown audience', 'ORACLE_AUDIENCE');
  return found;
}

/** The highest audience this account can use. */
export function audienceFor(user: Pick<User, 'role' | 'isRoot'>, permissions: string[]): OracleAudience {
  const principal = { id: 'oracle', role: user.role, isRoot: Boolean(user.isRoot), permissions };
  if (user.isRoot || user.role === 'ROOT_ADMIN') return 'MANAGEMENT';
  if (hasPermission(principal, 'supervisor.read')) return 'SUPERVISOR';
  if (user.role === 'STAFF') return 'STAFF';
  return 'MEMBER';
}

export function audienceAllowed(
  user: Pick<User, 'role' | 'isRoot'>,
  permissions: string[],
  audience: OracleAudience
): boolean {
  const def = AUDIENCES.find((a) => a.key === audience);
  if (!def) return false;
  const principal = { id: 'oracle', role: user.role, isRoot: Boolean(user.isRoot), permissions };
  switch (def.gate) {
    case 'member':
      return true;
    case 'staff':
      return user.role === 'STAFF' || Boolean(user.isRoot) || user.role === 'ROOT_ADMIN';
    case 'root':
      return Boolean(user.isRoot) || user.role === 'ROOT_ADMIN';
    default:
      return hasPermission(principal, def.gate);
  }
}

/** Every audience this account may open, highest first. */
export function audiencesFor(user: Pick<User, 'role' | 'isRoot'>, permissions: string[]): OracleAudience[] {
  const order: OracleAudience[] = ['MANAGEMENT', 'SUPERVISOR', 'STAFF', 'MEMBER'];
  return order.filter((a) => audienceAllowed(user, permissions, a));
}

/**
 * Resolve the audience for a request. A request may ask for a lower audience
 * (a supervisor talking to the member assistant is fine); asking for a higher
 * one is refused with 403 instead of being silently downgraded.
 */
export async function resolveAudience(
  user: User,
  requested?: string | null
): Promise<{ audience: OracleAudience; permissions: string[] }> {
  const permissions = await permissionsFor(user);
  if (!requested) return { audience: audienceFor(user, permissions), permissions };
  if (!AUDIENCE_LABEL_KEYS.includes(requested as OracleAudience)) {
    throw new ApiError(400, 'نوع مستخدم غير معروف / Unknown audience', 'ORACLE_AUDIENCE');
  }
  const audience = requested as OracleAudience;
  if (!audienceAllowed(user, permissions, audience)) {
    throw new ApiError(403, 'مش مسموح لك تفتح المساعد بهذه الصلاحية', 'ORACLE_FORBIDDEN');
  }
  return { audience, permissions };
}

const AUDIENCE_LABEL_KEYS: OracleAudience[] = ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'];

export function viewerBrief(
  user: Pick<User, 'id' | 'username' | 'role' | 'isRoot'>,
  permissions: string[],
  extra?: { displayName?: string | null; department?: string | null }
): OracleViewerBrief {
  return {
    id: user.id,
    username: user.username,
    displayName: extra?.displayName || user.username,
    role: user.role,
    isRoot: Boolean(user.isRoot),
    department: extra?.department ?? null,
    permissions
  };
}

/**
 * What ORACLE actually does, in its own words. Every entry names the real page
 * or endpoint behind it, and the ones that change data say they need a human.
 */
export const CAPABILITIES: OracleCapability[] = [
  { key: 'answer', ar: 'الإجابة عن أسئلة المنصة', en: 'Answer platform questions', where: 'قاعدة المعرفة + أرقام حقيقية', audience: ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'search', ar: 'البحث في أقسام المنصة', en: 'Search platform sections', where: '/admin/oracle/knowledge', audience: ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'explain', ar: 'شرح الخدمات', en: 'Explain services', where: 'قاعدة المعرفة', audience: ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'resolve', ar: 'مساعدة العضو على حل مشكلته', en: 'Help a member resolve a problem', where: 'المحادثة + خطوات من قاعدة المعرفة', audience: ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'handoff', ar: 'تحويل المحادثة لإنسان', en: 'Hand a conversation to a human', where: 'POST /api/oracle/conversations/[id]/handoff', audience: ['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: true },
  { key: 'summarise', ar: 'تلخيص المحادثات', en: 'Summarise conversations', where: 'POST /api/oracle/conversations/[id]/summarise', audience: ['STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'reports', ar: 'تحليل البلاغات', en: 'Analyse reports', where: '/admin/oracle/analyse', audience: ['STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'technical', ar: 'اكتشاف المشاكل التقنية واقتراح حلول', en: 'Spot technical problems and suggest fixes', where: '/admin/oracle/analyse', audience: ['STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'performance', ar: 'تحليل الأداء', en: 'Analyse performance', where: '/admin/oracle/analyse', audience: ['SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'generate', ar: 'توليد التقارير', en: 'Generate reports', where: 'POST /api/oracle/analyse', audience: ['SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'tasks', ar: 'المساعدة في توزيع المهام', en: 'Help distribute tasks', where: 'اقتراح يتحول لطلب موافقة', audience: ['SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'complaints', ar: 'تصنيف الشكاوى', en: 'Classify complaints', where: 'POST /api/oracle/analyse', audience: ['STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'translate', ar: 'ترجمة المحادثات', en: 'Translate conversations', where: 'POST /api/oracle/conversations/[id]/translate', audience: ['STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: false },
  { key: 'knowledge', ar: 'قاعدة معرفة قابلة للتحرير', en: 'Editable knowledge base', where: '/admin/oracle/knowledge', audience: ['STAFF', 'SUPERVISOR', 'MANAGEMENT'], performsAction: true },
  { key: 'monitor', ar: 'لوحة متابعة أداء المساعد نفسه', en: 'Assistant performance board', where: '/admin/oracle/monitor', audience: ['SUPERVISOR', 'MANAGEMENT'], performsAction: false }
];
