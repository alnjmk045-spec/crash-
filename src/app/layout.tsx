import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import { Shell } from '@/components/Shell';
import { AdSenseScript } from '@/components/AdSense';
import { AdsterraSiteFormats } from '@/components/Adsterra';
import { dir, type Lang } from '@/lib/i18n';
import { getSettings } from '@/lib/settings';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 }
  },
  openGraph: {
    type: 'website',
    siteName: 'FORTRESS',
    url: SITE_URL,
    locale: 'ar_AR'
  },
  title: {
    default: 'FORTRESS V3.0 — منصة اجتماعية وترفيهية وإعلانية',
    template: '%s · FORTRESS'
  },
  description:
    'FORTRESS V3.0 — منصة متكاملة للفيديوهات القصيرة، الألعاب، النقاط، والإعلانات. Social, entertainment and advertising platform.',
  applicationName: 'FORTRESS',
  icons: {
    icon: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"%3E%3Crect width="24" height="24" rx="6" fill="%23d4af37"/%3E%3Cpath d="M12 4 6 6.5v4.8c0 3.7 2.5 6.9 6 8.2 3.5-1.3 6-4.5 6-8.2V6.5L12 4Z" fill="%230a0a0b"/%3E%3C/svg%3E'
  }
};

export const viewport: Viewport = {
  themeColor: '#050505',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieLang = cookies().get('fortress_lang')?.value;
  const lang: Lang = cookieLang === 'en' ? 'en' : 'ar';
  let maintenance = false;
  try {
    maintenance = (await getSettings()).maintenanceMode;
  } catch {
    maintenance = false;
  }

  return (
    <html lang={lang} dir={dir(lang)} suppressHydrationWarning>
      <body
        style={
          {
            '--font-body': '"Segoe UI", Tahoma, "Noto Sans Arabic", system-ui, -apple-system, sans-serif',
            '--font-display': '"Segoe UI", Tahoma, "Noto Kufi Arabic", Georgia, serif'
          } as React.CSSProperties
        }
      >
        {maintenance && (
          <div className="bg-gold-500 px-4 py-2 text-center text-xs font-bold text-ink-950">
            {lang === 'ar'
              ? 'المنصة في وضع الصيانة — بعض الخدمات قد تكون غير متاحة مؤقتًا.'
              : 'Platform is in maintenance mode — some services may be temporarily unavailable.'}
          </div>
        )}
        <Shell lang={lang}>{children}</Shell>
        <AdSenseScript />
        <AdsterraSiteFormats />
      </body>
    </html>
  );
}
