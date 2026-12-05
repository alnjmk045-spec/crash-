'use client';

import { ConsoleShell, MaintenanceConsole } from '@/components/admin/command/consoles';

/** Maintenance center as a standalone page (directive section 6, item 26). */
export default function AdminMaintenancePage() {
  return (
    <ConsoleShell
      title="مركز الصيانة"
      blurb="نوافذ صيانة مجدولة برسالة واضحة للمستخدمين، وتشغيل وضع الصيانة العام فورًا مع سبب مكتوب."
    >
      <MaintenanceConsole />
    </ConsoleShell>
  );
}
