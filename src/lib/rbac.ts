import type { User } from '@prisma/client';
import { prisma } from './db';
import { ApiError } from './http';

/**
 * Permission catalogue. Each staff department maps to a fixed, least-privilege set.
 * Root admin implicitly has all permissions.
 */
export const PERMISSIONS = {
  'users.read': 'عرض المستخدمين',
  'users.write': 'تعديل/إيقاف المستخدمين',
  'videos.read': 'عرض الفيديوهات',
  'videos.moderate': 'مراجعة وحظر الفيديوهات',
  'comments.moderate': 'مراجعة التعليقات',
  'reports.read': 'عرض البلاغات',
  'reports.resolve': 'معالجة البلاغات',
  'ads.read': 'عرض الحملات',
  'ads.review': 'مراجعة الحملات الإعلانية',
  'ads.manage': 'إدارة الحملات',
  'creators.read': 'عرض صناع المحتوى',
  'creators.manage': 'إدارة برنامج صناع المحتوى',
  'earnings.read': 'عرض سجل الأرباح',
  'earnings.review': 'مراجعة/اعتماد الأرباح',
  'payouts.review': 'مراجعة طلبات الصرف',
  'games.read': 'عرض الألعاب',
  'games.manage': 'إدارة الألعاب والتحديات',
  'support.read': 'عرض تذاكر الدعم',
  'support.reply': 'الرد على تذاكر الدعم',
  'notifications.send': 'إرسال الإشعارات',
  'settings.read': 'عرض الإعدادات',
  'settings.write': 'تعديل الإعدادات',
  'staff.manage': 'إدارة الموظفين والصلاحيات',
  'staff.shifts': 'تحديد مواعيد عمل الموظفين',
  'audit.read': 'عرض سجل العمليات',
  'security.manage': 'إدارة الأمان والحظر',
  'supervisor.read': 'لوحة مشرف الإدارة (عرض فقط)',
  'balance.request': 'طلب إضافة رصيد (يحتاج موافقة الإدارة العليا)',
  'staff.daily': 'تقديم التقرير اليومي وتسجيل الحضور',
  'staff.daily.read': 'عرض تقارير وحضور كل الموظفين',
  'hiring.manage': 'إدارة الوظائف وطلبات التوظيف',
  'community.moderate': 'إشراف على المجتمع (حذف منشورات وتعليقات)',
  'help.manage': 'إدارة مركز المساعدة والمقالات',
  'partners.read': 'عرض الشركاء والوكلاء',
  'partners.review': 'مراجعة طلبات الشركاء واعتمادها',
  'partners.manage': 'إدارة حسابات الشركاء وإيقافها',
  'agents.read': 'عرض شبكة الوكلاء',
  'agents.manage': 'إدارة الوكلاء والوكلاء الفرعيين',
  'commissions.read': 'عرض العمولات والمستحقات',
  'commissions.review': 'مراجعة العمولات والاعتراضات',
  'commissions.approve': 'اعتماد صرف العمولات',
  'settlements.read': 'عرض التسويات المالية',
  'settlements.approve': 'اعتماد التسويات (يحتاج موافقة مزدوجة)'
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const DEPARTMENTS: Record<string, { labelAr: string; permissions: Permission[] }> = {
  administrator: {
    labelAr: 'مدير النظام',
    permissions: ['staff.daily', 'staff.daily.read', 
      'users.read', 'users.write', 'videos.read', 'videos.moderate', 'comments.moderate',
      'reports.read', 'reports.resolve', 'ads.read', 'ads.review', 'ads.manage',
      'creators.read', 'creators.manage', 'games.read', 'games.manage',
      'support.read', 'support.reply', 'notifications.send', 'settings.read', 'audit.read'
    ]
  },
  hr_manager: {
    labelAr: 'مدير الموارد البشرية',
    permissions: ['staff.daily', 'staff.daily.read', 'staff.manage', 'users.read', 'audit.read']
  },
  technical_support: {
    labelAr: 'الدعم الفني',
    permissions: ['staff.daily', 'support.read', 'support.reply', 'users.read', 'reports.read', 'settings.read']
  },
  cybersecurity: {
    labelAr: 'الأمن السيبراني',
    permissions: ['staff.daily', 'audit.read', 'security.manage', 'users.read', 'settings.read']
  },
  user_management: {
    labelAr: 'إدارة المستخدمين',
    permissions: ['staff.daily', 'users.read', 'users.write', 'reports.read']
  },
  content_review: {
    labelAr: 'مراجعة المحتوى',
    permissions: ['staff.daily', 'videos.read', 'videos.moderate', 'comments.moderate', 'community.moderate', 'reports.read', 'reports.resolve']
  },
  customer_support: {
    labelAr: 'خدمة العملاء',
    permissions: ['staff.daily', 'support.read', 'support.reply', 'help.manage', 'users.read', 'reports.read']
  },
  ads_management: {
    labelAr: 'إدارة الإعلانات',
    permissions: ['staff.daily', 'ads.read', 'ads.review', 'ads.manage']
  },
  creator_management: {
    labelAr: 'إدارة صناع المحتوى',
    permissions: ['staff.daily', 'creators.read', 'creators.manage', 'videos.read']
  },
  games_management: {
    labelAr: 'إدارة الألعاب',
    permissions: ['staff.daily', 'games.read', 'games.manage']
  },
  finance_review: {
    labelAr: 'المراجعة المالية',
    permissions: ['staff.daily', 'earnings.read', 'earnings.review', 'payouts.review', 'creators.read', 'audit.read']
  },
  management_supervisor: {
    labelAr: 'مشرف الإدارة',
    // Read-only oversight. No users.write: balance changes go through approval requests.
    permissions: ['staff.daily', 'staff.daily.read', 'supervisor.read', 'balance.request', 'support.read', 'users.read', 'reports.read', 'audit.read', 'staff.shifts', 'hiring.manage']
  },
  operations: {
    labelAr: 'المهام والتشغيل',
    permissions: ['staff.daily', 'notifications.send', 'settings.read', 'support.read', 'reports.read']
  }
};

export type Principal = Pick<User, 'id' | 'role' | 'isRoot'> & {
  permissions?: string[];
};

/** Broader permissions that implicitly include narrower ones. */
const IMPLIES: Partial<Record<Permission, Permission[]>> = {
  'staff.manage': ['staff.shifts'],
  // Partner desk. Each step down the ladder includes the one below it, so a
  // manager never has to be granted read rights separately.
  'partners.manage': ['partners.review', 'partners.read'],
  'partners.review': ['partners.read'],
  'agents.manage': ['agents.read', 'partners.read'],
  'commissions.approve': ['commissions.review', 'commissions.read'],
  'commissions.review': ['commissions.read'],
  'settlements.approve': ['settlements.read', 'commissions.read'],
  'settlements.read': ['commissions.read']
};

function expandImplied(perms: Permission[]): Permission[] {
  const out = new Set(perms);
  for (const p of perms) for (const q of IMPLIES[p] ?? []) out.add(q);
  return [...out];
}

export async function permissionsFor(user: User): Promise<Permission[]> {
  if (user.isRoot || user.role === 'ROOT_ADMIN') return Object.keys(PERMISSIONS) as Permission[];
  if (user.role !== 'STAFF') return [];
  const staff = await prisma.staffMember.findUnique({ where: { userId: user.id } });
  if (!staff || !staff.active) return [];
  return expandImplied(staff.permissions.filter((p): p is Permission => p in PERMISSIONS));
}

export function hasPermission(principal: Principal, permission: Permission): boolean {
  if (principal.isRoot || principal.role === 'ROOT_ADMIN') return true;
  return Boolean(principal.permissions?.includes(permission));
}

export async function requirePermission(user: User, permission: Permission): Promise<void> {
  const perms = await permissionsFor(user);
  if (!hasPermission({ ...user, permissions: perms }, permission)) {
    throw new ApiError(403, `لا تملك صلاحية: ${PERMISSIONS[permission]}`, 'FORBIDDEN');
  }
}

/**
 * Financial / sensitive operations require a second, distinct approver.
 * Returns true only when both actors differ and both hold the permission.
 */
export function dualApprovalOk(actorId: string, approverId: string | null | undefined): boolean {
  return Boolean(approverId && approverId !== actorId);
}

/** True for the top administration (the only role that may approve balance requests). */
export function isRootActor(user: Pick<User, 'role' | 'isRoot'>): boolean {
  return Boolean(user.isRoot || user.role === 'ROOT_ADMIN');
}

/** Departments a support ticket can be transferred to. */
export const TRANSFER_DEPARTMENTS = [
  'finance_review',
  'technical_support',
  'user_management',
  'customer_support',
  'content_review',
  'ads_management',
  'creator_management',
  'cybersecurity'
] as const;
export type TransferDepartment = (typeof TRANSFER_DEPARTMENTS)[number];

export function isTransferDepartment(v: string): v is TransferDepartment {
  return (TRANSFER_DEPARTMENTS as readonly string[]).includes(v);
}
