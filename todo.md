# AdSense integration

## Code (done)
- [x] src/lib/adsense.ts — env-driven publisher/slot config
- [x] src/components/AdSense.tsx — AdSenseScript + AdSenseUnit + AdSenseGate
- [x] src/app/ads.txt/route.ts — dynamic ads.txt from env
- [x] Script loaded once in src/app/layout.tsx
- [x] Units placed: home sidebar, /games, /u/[username], /shorts (2 spots)
- [x] tsc --noEmit clean
- [x] npm run build clean
- [x] pushed to main (c9b0f1b) + deployed to production

## Waiting on the owner
- [ ] AdSense publisher id (ca-pub-…)
- [ ] ad unit slot id
- [ ] set NEXT_PUBLIC_ADSENSE_CLIENT + NEXT_PUBLIC_ADSENSE_SLOT in Vercel
- [ ] redeploy + verify script tag & /ads.txt live
