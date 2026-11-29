import { adsensePublisherId } from '@/lib/adsense';

/**
 * Serves /ads.txt dynamically so the publisher id never has to be committed to
 * the repository. Google reads this file to authorise sellers of the inventory.
 */
export const dynamic = 'force-static';

export function GET() {
  const pub = adsensePublisherId();
  const body = pub
    ? `google.com, pub-${pub}, DIRECT, f08c47fec0942fa0\n`
    : '# AdSense publisher id not configured yet.\n';

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600'
    }
  });
}
