'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ScreenHeader, ScreenBody, useScreenData } from '@/components/admin/command/ui';
import { screenByKey } from '@/lib/command/screens';

/**
 * One COMMAND CENTER screen. The registry decides the title, the permission and
 * the API key; the API enforces the permission again on the server.
 */
export default function CommandScreenPage() {
  const params = useParams<{ screen: string }>();
  const key = typeof params?.screen === 'string' ? params.screen : '';
  const def = screenByKey(key);
  const { data, loading, error, status, reload } = useScreenData(key || 'overview');

  if (!def) {
    return (
      <div className="panel p-6 text-center">
        <h2 className="heading text-lg">شاشة غير معروفة</h2>
        <p className="muted mt-1 text-xs">الرابط ده مش من شاشات مركز القيادة.</p>
        <Link href="/admin/command" className="btn btn-gold mt-4">النظرة الحية</Link>
      </div>
    );
  }

  return (
    <div>
      <ScreenHeader title={def.ar} blurb={def.blurb} screenKey={def.key} />
      <ScreenBody data={data} loading={loading} error={error} status={status} onRetry={reload} />
    </div>
  );
}
