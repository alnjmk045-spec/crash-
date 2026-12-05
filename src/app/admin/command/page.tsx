'use client';

import { ScreenHeader, ScreenBody, useScreenData } from '@/components/admin/command/ui';
import { screenByKey } from '@/lib/command/screens';

/** /admin/command — Live Overview, the landing screen of the command center. */
export default function CommandOverviewPage() {
  const def = screenByKey('overview')!;
  const { data, loading, error, status, reload } = useScreenData('overview');
  return (
    <div>
      <ScreenHeader title={def.ar} blurb={def.blurb} screenKey={def.key} />
      <ScreenBody data={data} loading={loading} error={error} status={status} onRetry={reload} />
    </div>
  );
}
