'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ScreenHeader, ScreenBody, useScreenData } from '@/components/admin/command/ui';
import {
  LiveEmptyState,
  LiveErrorState,
  LiveLoadingState,
  LiveOverview,
  type LiveConnectionStatus
} from '@/components/admin/command/live';
import { screenByKey } from '@/lib/command/screens';

/**
 * The LIVE screen reports its own connection state honestly: it is paused while
 * the tab is hidden (the stream closes then), it reports an error when the last
 * collection failed, and it only claims "connected" once data is on screen.
 */
function useLiveConnection(loading: boolean, hasData: boolean, error: string | null): LiveConnectionStatus {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
  if (error) return 'error';
  if (hidden) return 'paused';
  if (!hasData) return loading ? 'reconnecting' : 'offline';
  return 'connected';
}

/**
 * One COMMAND CENTER screen. The registry decides the title, the permission and
 * the API key; the API enforces the permission again on the server.
 *
 * The LIVE overview renders through its own presentation components so there is
 * a single LIVE screen fed by the single data layer, not a second copy of it.
 */
export default function CommandScreenPage() {
  const params = useParams<{ screen: string }>();
  const key = typeof params?.screen === 'string' ? params.screen : '';
  const def = screenByKey(key);
  const { data, loading, error, status, reload } = useScreenData(key || 'overview');
  const connection = useLiveConnection(loading, Boolean(data), error);

  if (!def) {
    return (
      <div className="panel p-6 text-center">
        <h2 className="heading text-lg">شاشة غير معروفة</h2>
        <p className="muted mt-1 text-xs">الرابط ده مش من شاشات مركز القيادة.</p>
        <Link href="/admin/command" className="btn btn-gold mt-4">النظرة الحية</Link>
      </div>
    );
  }

  if (def.key === 'overview') {
    return (
      <div>
        {error ? (
          <LiveErrorState description={error} onRetry={reload} />
        ) : data ? (
          <LiveOverview payload={data} connection={connection} title={def.ar} description={def.blurb} />
        ) : loading ? (
          <LiveLoadingState />
        ) : (
          <LiveEmptyState />
        )}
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
