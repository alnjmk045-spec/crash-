/**
 * The staff departments the partner work is split across, and the permission
 * each one needs to do its job. The keys are the permission strings the rest of
 * the app already checks, so a department is a label over existing powers and
 * not a second permission system.
 */
export type PartnerDepartment = {
  id: string;
  labelAr: string;
  permission: string;
  scopeAr: string;
};

export const PARTNER_DEPARTMENTS: PartnerDepartment[] = [
  {
    id: 'partners',
    labelAr: 'مدير الشركاء',
    permission: 'users.write',
    scopeAr: 'مراجعة طلبات الشراكة واعتماد الحسابات وإيقافها.'
  },
  {
    id: 'agents',
    labelAr: 'مسؤول الوكلاء',
    permission: 'users.write',
    scopeAr: 'متابعة شبكة الوكلاء وحالاتها.'
  },
  {
    id: 'commissions',
    labelAr: 'المراجع المالي',
    permission: 'earnings.review',
    scopeAr: 'اعتماد المستحقات وإلغاء ما لم يُدفع بعد.'
  },
  {
    id: 'settlements',
    labelAr: 'مسؤول التسويات',
    permission: 'earnings.read',
    scopeAr: 'قراءة الأرصدة والتقارير دون اعتماد.'
  }
];

/** The departments a set of permissions covers. */
export function departmentsFor(permissions: string[]): PartnerDepartment[] {
  return PARTNER_DEPARTMENTS.filter((d) => permissions.includes(d.permission));
}
