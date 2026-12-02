import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // phylonames.org is fully static: `next build` writes plain files to out/.
  output: "export",
  // Existing Code URLs end in a slash (e.g. /code/articles/8/) and are cited in print.
  trailingSlash: true,
  // Static export has no image optimization server.
  images: { unoptimized: true },
  transpilePackages: ["@ispn/ui"],
};

export default nextConfig;
