import type { NextConfig } from "next";

/**
 * Listing photos come from the API's public storage (Cloudflare R2). Only that address is allowed, so this server
 * never resizes images from anywhere else. PHOTO_CDN_URL is the API's CDN_URL, e.g. https://pub-xxxx.r2.dev
 */
const photoHost = process.env.PHOTO_CDN_URL ? new URL(process.env.PHOTO_CDN_URL) : null;

const nextConfig: NextConfig = {
  images: {
    remotePatterns: photoHost ? [{ protocol: photoHost.protocol.replace(':', '') as 'https' | 'http', hostname: photoHost.hostname, pathname: '/**', search: '' }] : [],
  },
  experimental: {
    // Profile photos are shrunk in the browser first (well under 1 MB); this leaves room for large phone photos that can't be.
    serverActions: { bodySizeLimit: '2mb' },
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Signed-in pages moved into the tenant and landlord dashboards. Old links (emails, bookmarks, payment returns)
  // keep working; query strings such as ?payment=done carry over. Temporary (307) while the routes settle.
  async redirects() {
    return [
      { source: "/account", destination: "/tenant", permanent: false },
      { source: "/account/saved", destination: "/tenant/saved", permanent: false },
      { source: "/bookings/:id", destination: "/tenant/bookings/:id", permanent: false },
      // Tenants can no longer turn into landlords; landlords sign up for a landlord account.
      { source: "/landlord/start", destination: "/sign-up?intent=list", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
