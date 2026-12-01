import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import { Cairo, Reem_Kufi } from 'next/font/google';
import { Shell } from '@/components/Shell';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import Splash from '@/components/Splash';
import { AdSenseScript } from '@/components/AdSense';
import { AdsterraSiteFormats } from '@/components/Adsterra';
import { dir, type Lang } from '@/lib/i18n';
import { getSettings } from '@/lib/settings';
import { SITE_URL } from '@/lib/site';

const cairo = Cairo({ subsets: ['arabic', 'latin'], weight: ['400', '500', '600', '700', '800', '900'], display: 'swap', variable: '--font-cairo' });
const reem = Reem_Kufi({ subsets: ['arabic', 'latin'], weight: ['500', '700'], display: 'swap', variable: '--font-reem' });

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
    locale: 'ar_AR',
    images: [{ url: '/og-banner.jpg', width: 1200, height: 675, alt: 'FORTRESS V3.0' }]
  },
  twitter: { card: 'summary_large_image', images: ['/og-banner.jpg'] },
  title: {
    default: 'FORTRESS V3.0 — منصة اجتماعية وترفيهية وإعلانية',
    template: '%s · FORTRESS'
  },
  description:
    'FORTRESS V3.0 — منصة متكاملة للفيديوهات القصيرة، الألعاب، النقاط، والإعلانات. Social, entertainment and advertising platform.',
  applicationName: 'FORTRESS',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    shortcut: ['/favicon.ico'],
    other: [{ rel: 'mask-icon', url: '/fortress-icon.png', color: '#D4AF37' }]
  },
  manifest: '/manifest.webmanifest'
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
    <html lang={lang} dir={dir(lang)} className={`${cairo.variable} ${reem.variable}`} suppressHydrationWarning>
      <body
        style={
          {
            '--font-body': 'var(--font-cairo), "Segoe UI", Tahoma, system-ui, sans-serif',
            '--font-display': 'var(--font-cairo), "Segoe UI", Tahoma, serif'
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
        <Splash />
        <Shell lang={lang}>{children}</Shell>
        <UpdatePrompt />
        <AdSenseScript />
        <AdsterraSiteFormats />
      </body>
    </html>
  );
}
