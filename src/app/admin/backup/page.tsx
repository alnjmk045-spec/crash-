'use client';

import { ConsoleShell, BackupConsole } from '@/components/admin/command/consoles';

/** Backup center as a standalone page (directive section 6, item 24). */
export default function AdminBackupPage() {
  return (
    <ConsoleShell
      title="مركز النسخ الاحتياطي"
      blurb="نسخة من كل جدول على حدة، بحجمها وعدد صفوفها، مع سجل لكل تشغيل. النسخة بتتحفظ في التخزين المُعدّ، ولو التخزين مش متظبط الصفحة بتقول كده."
    >
      <BackupConsole />
    </ConsoleShell>
  );
}
