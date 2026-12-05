'use client';

import Link from 'next/link';
import { ConsoleShell, RolesConsole } from '@/components/admin/command/consoles';

/**
 * Role management as its own admin page (directive section 6, item 3).
 * Same component the command center uses: one editor, one place where
 * permissions are written.
 */
export default function AdminRolesPage() {
  return (
    <ConsoleShell
      title="إدارة الأدوار"
      blurb="أنشئ حسابات الموظفين، حدّد أقسامهم وصلاحياتهم، وأوقف أي حساب بضغطة. كل تعديل بيتسجل في سجل العمليات."
      action={
        <Link href="/admin/permissions" className="btn btn-ghost h-8 px-2.5 text-[11px]">
          مركز الصلاحيات
        </Link>
      }
    >
      <RolesConsole />
    </ConsoleShell>
  );
}
