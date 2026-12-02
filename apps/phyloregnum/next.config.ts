import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  transpilePackages: ["@ispn/regnum-schema", "@ispn/ui"],
};

export default nextConfig;
