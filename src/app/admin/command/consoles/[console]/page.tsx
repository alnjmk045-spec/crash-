'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { consoleByKey } from '@/lib/command/consoles';
import {
  BackupConsole,
  ConsoleShell,
  FlagsConsole,
  FraudConsole,
  IntegrationsConsole,
  MaintenanceConsole,
  ReportsConsole,
  RolesConsole
} from '@/components/admin/command/consoles';

export default function ConsolePage() {
  const params = useParams<{ console: string }>();
  const key = typeof params?.console === 'string' ? params.console : '';
  const def = consoleByKey(key);

  if (!def) {
    return (
      <div className="panel p-6 text-center">
        <h2 className="heading text-lg">مركز غير معروف</h2>
        <Link href="/admin/command/consoles" className="btn btn-gold mt-4">كل المراكز</Link>
      </div>
    );
  }

  const body =
    def.key === 'roles' ? <RolesConsole /> :
    def.key === 'flags' ? <FlagsConsole /> :
    def.key === 'backup' ? <BackupConsole /> :
    def.key === 'maintenance' ? <MaintenanceConsole /> :
    def.key === 'integrations' ? <IntegrationsConsole /> :
    def.key === 'fraud' ? <FraudConsole /> :
    <ReportsConsole />;

  return (
    <ConsoleShell
      title={def.ar}
      blurb={def.blurb}
      action={
        <Link href="/admin/command/consoles" className="btn btn-ghost h-8 px-2.5 text-[11px]">
          كل المراكز
        </Link>
      }
    >
      {body}
    </ConsoleShell>
  );
}
