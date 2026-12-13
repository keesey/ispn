import type { NextConfig } from "next";

/**
 * Sent with every response. Pages may not be framed by other sites, so no one can lay a page
 * under their own and trick a click (frame-ancestors, and X-Frame-Options for older browsers).
 * Vercel adds Strict-Transport-Security itself.
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  agentRules: false,
  // ORCID rejects "localhost" redirect URIs, so sign-in is developed at http://127.0.0.1:3001;
  // let the dev server's live reload work from there too.
  allowedDevOrigins: ["127.0.0.1"],
  transpilePackages: ["@ispn/regnum-db", "@ispn/regnum-schema", "@ispn/taxa", "@ispn/ui"],
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  // The account page replaces the old site's sign-up and log-in pages.
  redirects: async () =>
    ["/login", "/signup"].map((source) => ({
      source,
      destination: "/account",
      permanent: true,
    })),
};

export default nextConfig;
