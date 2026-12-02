import type { NextConfig } from "next";
import { redirects } from "./redirects";

const nextConfig: NextConfig = {
  // Existing Code URLs end in a slash (e.g. /code/articles/8/) and are cited in print.
  trailingSlash: true,
  transpilePackages: ["@ispn/ui"],
  // Old URLs of the Code (e.g. /art8.html, /code/chapters/2/).
  redirects: async () => redirects,
};

export default nextConfig;
