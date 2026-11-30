import { ADMOB_APP_ID } from '@/lib/admob';

/**
 * Serves /app-ads.txt — required by AdMob for app verification.
 *
 * Google looks for this file at the root of the developer website listed on the
 * app's Play Store page. It must contain the AdMob publisher id, not the app id.
 */
export const dynamic = 'force-static';

export function GET() {
  const pub = /^ca-app-pub-(\d{10,20})[~/]/.exec(ADMOB_APP_ID)?.[1];
  const body = pub
    ? `google.com, pub-${pub}, DIRECT, f08c47fec0942fa0\n`
    : '# AdMob publisher id not configured yet.\n';

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600'
    }
  });
}
