import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import './globals.css';
import './v4.css';
import './v5.css';
import './casino-v6.css';
import './casino-v6-games.css';
import { Shell } from '@/components/Shell';
import { AppVariantProvider } from '@/components/AppVariantProvider';
import { resolveVariant } from '@/lib/app-variant';
import UgcTermsGate from '@/components/UgcTermsGate';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { InstallPrompt } from '@/components/InstallPrompt';
import A11yBoot from '@/components/A11yBoot';
import Splash from '@/components/Splash';
import { AdSenseScript } from '@/components/AdSense';
import { dir, type Lang } from '@/lib/i18n';
import { getSettings } from '@/lib/settings';
import { LOCKDOWN } from '@/lib/lockdown';
import { Lockdown } from '@/components/Lockdown';
import { Analytics } from '@vercel/analytics/next';
import { SITE_URL, OG_IMAGE, OG_IMAGE_URL } from '@/lib/site';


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
    title: 'FORTRESS V4.0 — منصة اجتماعية وترفيهية وإعلانية',
    description:
      'FORTRESS V4.0 — منصة متكاملة للفيديوهات القصيرة، الألعاب، النقاط، والإعلانات. Social, entertainment and advertising platform.',
    images: [OG_IMAGE]
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FORTRESS V4.0 — منصة اجتماعية وترفيهية وإعلانية',
    description:
      'FORTRESS V4.0 — منصة متكاملة للفيديوهات القصيرة، الألعاب، النقاط، والإعلانات. Social, entertainment and advertising platform.',
    images: [{ url: OG_IMAGE_URL, alt: 'FORTRESS V4.0' }]
  },
  title: {
    default: 'FORTRESS V4.0 — منصة اجتماعية وترفيهية وإعلانية',
    template: '%s · FORTRESS'
  },
  description:
    'FORTRESS V4.0 — منصة متكاملة للفيديوهات القصيرة، الألعاب، النقاط، والإعلانات. Social, entertainment and advertising platform.',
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
  themeColor: '#05050a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieLang = cookies().get('fortress_lang')?.value;
  const lang: Lang = cookieLang === 'en' ? 'en' : 'ar';
  // The middleware marks the requests it turned away, so the shell never
  // renders around the development screen. /login stays a real form: the owner
  // has to be able to sign back in.
  if (LOCKDOWN && headers().get('x-fp-lock') === '1') {
    return (
      <html lang={lang} dir={dir(lang)} suppressHydrationWarning>
        <body>
          <Lockdown lang={lang} />
        </body>
      </html>
    );
  }
  // 'play' inside the Google Play build (see src/lib/app-variant.ts). The
  // website resolves to 'web' exactly as before.
  const variant = resolveVariant(headers());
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
            '--font-body': 'var(--font-cairo), "Segoe UI", Tahoma, system-ui, sans-serif',
            '--font-display': 'var(--font-reem), var(--font-cairo), "Segoe UI", Tahoma, serif'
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
        {/* The APK update prompt and the "install the app" banner are website
            affordances. A Play build updates through Play, so neither is
            rendered inside it. */}
        {variant === 'web' && <UpdatePrompt />}
        {variant === 'web' && <InstallPrompt />}
        <AppVariantProvider variant={variant}>
          <Shell lang={lang} variant={variant}>{children}</Shell>
          {variant === 'play' && <UgcTermsGate lang={lang} />}
        </AppVariantProvider>
        <A11yBoot />
        <AdSenseScript />
        <Analytics />
      </body>
    </html>
  );
}
