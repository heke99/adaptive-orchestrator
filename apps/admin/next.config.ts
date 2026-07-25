import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@adaptive/ui"],
  poweredByHeader: false,
};

export default nextConfig;
