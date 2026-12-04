import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
