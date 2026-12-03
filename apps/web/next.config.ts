import type { NextConfig } from "next";
const apiInternalUrl = process.env.API_INTERNAL_URL ?? "http://localhost:3001";
const config: NextConfig = {
  transpilePackages: ["@dineflow/contracts"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiInternalUrl}/api/:path*`,
      },
      {
        source: "/socket.io/:path*",
        destination: `${apiInternalUrl}/socket.io/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${apiInternalUrl}/uploads/:path*`,
      },
    ];
  },
};
export default config;
