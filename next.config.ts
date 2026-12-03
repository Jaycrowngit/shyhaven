import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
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
