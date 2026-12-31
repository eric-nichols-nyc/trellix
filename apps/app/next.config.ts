import type { NextConfig } from "next";
import { env } from "./env";

const nextConfig: NextConfig = {
  rewrites() {
    if (env.NEXT_PUBLIC_API_URL !== "/backend") {
      return Promise.resolve([]);
    }
    return Promise.resolve([
      {
        source: "/backend/api/:path*",
        destination: `${env.API_URL}/api/:path*`,
      },
    ]);
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**",
      },
    ],
  },
  transpilePackages: ["@repo/card-positioning", "@repo/schemas"],
};

export default nextConfig;
