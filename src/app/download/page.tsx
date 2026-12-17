import type { Metadata } from 'next';
import { apkArtifact } from '@/lib/apk-artifact';
import DownloadClient from './DownloadClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'تحميل تطبيق فورتريس',
  description: 'نزّل تطبيق FORTRESS على أندرويد: إشعارات فورية، تشغيل أسرع، وإعلانات مكافأة.'
};

/**
 * The download page reads the artifact before it renders: the version from the
 * same record the installed app polls, the size from the file on disk. The
 * dialog shows what the button will actually hand over.
 */
export default async function DownloadPage() {
  const artifact = await apkArtifact();
  return <DownloadClient artifact={artifact} />;
}
