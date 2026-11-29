import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/admin/',
          '/api/',
          '/studio',
          '/wallet',
          '/settings',
          '/notifications',
          '/upload',
          '/login',
          '/register',
          '/forgot-password',
          '/reset-password',
          '/invite',
          '/join'
        ]
      },
      // AdSense crawler must be able to read the whole public site.
      { userAgent: 'Mediapartners-Google', allow: '/' },
      { userAgent: 'AdsBot-Google', allow: '/' }
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL
  };
}
