'use client';

import { t, type Lang } from '@/lib/account-settings';

/** Downloads the JSON export. It is a plain link so the browser handles the file. */
export function ExportButton({ lang }: { lang: Lang }) {
  return (
    <a href="/api/account/export" download className="btn btn-gold inline-block text-sm">
      {t(lang, 'تحميل نسخة من بياناتي', 'Download a copy of my data')}
    </a>
  );
}
