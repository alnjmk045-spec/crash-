'use client';

import { ConsoleShell, IntegrationsConsole } from '@/components/admin/command/consoles';

/** Integration center as a standalone page (directive section 6, item 22). */
export default function AdminIntegrationsPage() {
  return (
    <ConsoleShell
      title="مركز التكاملات"
      blurb="كل تكامل بحالته الحقيقية: متظبط أو ناقص إعداد. الصفحة بتقرأ وجود المتغيّرات على السيرفر، مش بتعرض أي مفتاح."
    >
      <IntegrationsConsole />
    </ConsoleShell>
  );
}
