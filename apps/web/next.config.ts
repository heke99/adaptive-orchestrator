import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@adaptive/ui", "@adaptive/canonical-model"],
  poweredByHeader: false,
};

export default nextConfig;
