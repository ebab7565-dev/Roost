/** @type {import('next').NextConfig} */
const noindex = process.env.NESTEGG_STAGING === '1' || process.env.NESTEGG_PUBLIC_DEMO === '1';
export default {
  transpilePackages: ['@roost/core', '@roost/ingest', '@roost/geo'],
  images: {
    // Illustrative suburb photography only (see app/ListingPhoto.tsx).
    remotePatterns: [{ protocol: 'https', hostname: 'thumb.wikimedia.org', pathname: '/wikipedia/commons/**' },
      { protocol: 'https', hostname: 'upload.wikimedia.org', pathname: '/wikipedia/commons/**' }],
  },
  // Staging and the public demo are never indexable (robots.ts/metadata agree).
  async headers() {
    if (!noindex) return [];
    return [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }];
  },
};
