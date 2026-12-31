import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  transpilePackages: ["@repo/design-system", "@repo/card-positioning"],
};

export default config;
