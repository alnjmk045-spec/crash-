/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now())
  },
  experimental: {
    // Ship the Arabic font with the OG image function bundle.
    outputFileTracingIncludes: {
      '/api/og/autopilot': ['./src/app/api/og/autopilot/fonts/**']
    }
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'image.mux.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: '**.cloudfront.net' }
    ]
  },
  async rewrites() {
    // The installed Android app polls /downloads/version.json; serve it from the admin-set setting.
    return { beforeFiles: [{ source: '/downloads/version.json', destination: '/api/app/version' }] };
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
          // The preview toolbar's floating button sits on top of page content on
          // phones; a review copy should show the product, not the tooling.
          { key: 'x-vercel-skip-toolbar', value: '1' }
        ]
      }
    ];
  }
};
export default nextConfig;
