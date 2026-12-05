'use client';

import Link from 'next/link';
import { ConsoleShell, FlagsConsole } from '@/components/admin/command/consoles';

/** Feature flags as a standalone page (directive section 6, item 29). */
export default function AdminFlagsPage() {
  return (
    <ConsoleShell
      title="مفاتيح الميزات"
      blurb="كل مفتاح له مستهلك حقيقي في الكود. الإطفاء بيوقف الميزة فورًا من غير نشر جديد."
      action={
        <Link href="/admin/config" className="btn btn-ghost h-8 px-2.5 text-[11px]">
          الإعدادات العامة
        </Link>
      }
    >
      <FlagsConsole />
    </ConsoleShell>
  );
}
