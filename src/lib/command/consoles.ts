/** Registry of the admin consoles that ship with the COMMAND CENTER. */
import type { Permission } from '@/lib/rbac';

export type ConsoleKey = 'roles' | 'flags' | 'backup' | 'maintenance' | 'integrations' | 'fraud' | 'reports';

export type ConsoleDef = {
  key: ConsoleKey;
  ar: string;
  en: string;
  blurb: string;
  /** Permission needed to open it. */
  permission: Permission;
  /** Permission needed for its write actions. */
  writePermission: Permission;
  icon: string;
};

export const CONSOLES: ConsoleDef[] = [
  {
    key: 'roles',
    ar: 'محرّر الأدوار والصلاحيات',
    en: 'Roles & Permissions',
    blurb: 'صلاحيات كل موظف على حدة، وقوالب الأقسام كما هي في الكود',
    permission: 'staff.manage',
    writePermission: 'staff.manage',
    icon: 'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Zm-3 10 2 2 4-4'
  },
  {
    key: 'flags',
    ar: 'مفاتيح الميزات',
    en: 'Feature Flags',
    blurb: 'مفاتيح حقيقية بمستهلكين معروفين، ومفاتيح بيئة للقراءة فقط',
    permission: 'settings.read',
    writePermission: 'settings.write',
    icon: 'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M11 16v4'
  },
  {
    key: 'backup',
    ar: 'مركز النسخ الاحتياطي',
    en: 'Backup Centre',
    blurb: 'ما تملكه فعلاً، وما ينقص لتشغيل نسخ مجدول',
    permission: 'settings.read',
    writePermission: 'settings.write',
    icon: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3Zm8 3v12c0 1.7-3.6 3-8 3s-8-1.3-8-3V6m16 6c0 1.7-3.6 3-8 3s-8-1.3-8-3'
  },
  {
    key: 'maintenance',
    ar: 'مركز الصيانة',
    en: 'Maintenance Centre',
    blurb: 'وضع الصيانة ونوافذه المجدولة — بتظهر للمستخدمين فعلاً',
    permission: 'settings.read',
    writePermission: 'settings.write',
    icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2-1.2L14.6 3h-4l-.4 2.4a7.5 7.5 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2 1.2l.4 2.4h4l.4-2.4a7.5 7.5 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z'
  },
  {
    key: 'integrations',
    ar: 'مركز التكاملات',
    en: 'Integration Centre',
    blurb: 'كل تكامل: مُعد أو ناقص، والدليل من البيئة',
    permission: 'settings.read',
    writePermission: 'settings.read',
    icon: 'M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0V8Zm5 8v5'
  },
  {
    key: 'fraud',
    ar: 'مركز الاحتيال',
    en: 'Fraud Lab',
    blurb: 'إشارات محسوبة من سجلات حقيقية، مع قرار فرز لكل إشارة',
    permission: 'security.manage',
    writePermission: 'security.manage',
    icon: 'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3ZM9 12l2 2 4-4'
  },
  {
    key: 'reports',
    ar: 'باني التقارير',
    en: 'Report Builder',
    blurb: 'تقارير من مجموعات بيانات محددة مسبقًا، مع تصدير CSV',
    permission: 'settings.read',
    writePermission: 'settings.read',
    icon: 'M4 20V10m5 10V4m5 16v-7m5 7V8'
  }
];

export const CONSOLE_KEYS: ConsoleKey[] = CONSOLES.map((c) => c.key);

export function consoleByKey(key: string | null | undefined): ConsoleDef | undefined {
  return CONSOLES.find((c) => c.key === key);
}
