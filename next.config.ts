import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // maplabo.jp/rb/* is reverse-proxied to this app; allow Server Actions CSRF.
  experimental: {
    serverActions: {
      allowedOrigins: ["maplabo.jp", "www.maplabo.jp", "barvel-review.vercel.app"],
    },
  },
  async rewrites() {
    return [
      // Public URL: https://maplabo.jp/rb/{storeId}
      // App route remains /{storeId}
      {
        source: "/rb/:storeId",
        destination: "/:storeId",
      },
      {
        source: "/rb/:storeId/:path*",
        destination: "/:storeId/:path*",
      },
    ];
  },
};

export default nextConfig;
