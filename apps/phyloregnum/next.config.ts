import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  // ORCID rejects "localhost" redirect URIs, so sign-in is developed at http://127.0.0.1:3001;
  // let the dev server's live reload work from there too.
  allowedDevOrigins: ["127.0.0.1"],
  transpilePackages: ["@ispn/regnum-db", "@ispn/regnum-schema", "@ispn/ui"],
  // The account page replaces the old site's sign-up and log-in pages.
  redirects: async () =>
    ["/login", "/signup"].map((source) => ({
      source,
      destination: "/account",
      permanent: true,
    })),
};

export default nextConfig;
