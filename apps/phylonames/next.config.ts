import type { NextConfig } from "next";

/**
 * Old URLs of the site, as [source, destination]. The Code is cited by its URLs, so every
 * address the old site served still works.
 *
 * Browsers keep the fragment of the requested URL, so /code/chapters/2#article-4.1 lands on
 * Article 4.1. /code/chapters/1 is not here: it was the page holding Articles 1 to 3, so its
 * fragments now belong to three different pages, and src/app/code/chapters/1 sends each on.
 *
 * Kept in this file rather than imported: the dev server restarts when next.config.ts changes,
 * but not when a module it imports does, so an imported list goes stale until a restart.
 */
const legacy: [source: string, destination: string][] = [
  // Pages of the Code that only redirected: the chapters, divisions and appendices to their first
  // page.
  ["/code/appendices", "/code/appendices/a"],
  ["/code/chapters/2", "/code/articles/4"],
  ["/code/chapters/3", "/code/articles/6"],
  ["/code/chapters/4", "/code/articles/9"],
  ["/code/chapters/5", "/code/articles/12"],
  ["/code/chapters/6", "/code/articles/16"],
  ["/code/chapters/7", "/code/articles/17"],
  ["/code/chapters/8", "/code/articles/19"],
  ["/code/chapters/9", "/code/articles/20"],
  ["/code/chapters/10", "/code/articles/21"],
  ["/code/chapters/11", "/code/articles/22"],
  ["/code/divisions/2", "/code/articles/1"],
  // Meeting programs, which /documents/ also served: the same files as these.
  ["/documents/IPNM.pdf", "/pdf/ispn_meeting_1.pdf"],
  ["/documents/ISPN_Meeting_Program.pdf", "/pdf/ispn_meeting_2.pdf"],
  ["/documents/ISPN3_Halifax_2008.pdf", "/pdf/ispn_meeting_3.pdf"],
  // News articles, which had their own pages under /news/items/.
  ["/news/items/:id", "/news/:id"],
  // The site before the Code moved under /code/.
  ["/appendixa.html", "/code/appendices/a"],
  ["/appendixb.html", "/code/appendices/b"],
  ["/appendixc.html", "/code/appendices/c"],
  ["/art1-3.html", "/code/articles/1"],
  ["/art4-5.html", "/code/articles/4"],
  ["/art6.html", "/code/articles/6"],
  ["/art7.html", "/code/articles/7"],
  ["/art8.html", "/code/articles/8"],
  ["/art9.html", "/code/preface/literature-cited"],
  ["/art10.html", "/code/articles/10"],
  ["/art11.html", "/code/articles/11"],
  ["/art12.html", "/code/articles/12"],
  ["/art13.html", "/code/articles/13"],
  ["/art14.html", "/code/articles/14"],
  ["/art15.html", "/code/articles/15"],
  ["/art16.html", "/code/articles/16"],
  ["/art17.html", "/code/articles/17"],
  ["/art18.html", "/code/articles/18"],
  ["/art19.html", "/code/articles/19"],
  ["/art20.html", "/code/articles/20"],
  ["/art21.html", "/code/articles/21"],
  ["/art22.html", "/code/articles/22"],
  ["/citations.html", "/code/articles/11"],
  ["/documents.html", "/documents"],
  ["/events.html", "/events"],
  ["/glossary.html", "/code/glossary"],
  ["/indx.html", "/code/index"],
  ["/preamble.html", "/code/preamble"],
  ["/preface.html", "/code/preface"],
  ["/principles.html", "/code/divisions/1"],
  ["/table1.html", "/code/appendices/c"],
  ["/toc.html", "/code#toc"],
  ["/index.html", "/"],
  ["/:path*/index.html", "/:path*"],
];

const redirects = legacy.map(([source, destination]) => ({
  source,
  destination,
  permanent: true,
}));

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
  // URLs have no trailing slash: /code/articles/8. Next answers /code/articles/8/ (the form the
  // old site redirected to, so also cited) with a permanent redirect, keeping any fragment.
  transpilePackages: ["@ispn/ui"],
  redirects: async () => redirects,
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

export default nextConfig;
