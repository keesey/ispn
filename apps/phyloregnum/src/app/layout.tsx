import "./globals.css";

import { SiteFooter, sites } from "@ispn/ui";
import { css } from "@ispn/ui/css";
import type { Metadata, Viewport } from "next";
import { signInAvailable } from "@/auth";
import { Header } from "@/components/Header";
import { JsonLd } from "@/components/JsonLd";
import { DESCRIPTION, siteOpenGraph, siteTwitter } from "@/lib/pageMetadata";
import { ORGANIZATION, WEBSITE } from "@/lib/structuredData";
import type { ReactNode } from "react";

/**
 * Defaults for every page. No canonical URL or og:url here: pages inherit what the layout sets,
 * so each page gives its own (see pageMetadata).
 */
export const metadata: Metadata = {
  description: DESCRIPTION,
  openGraph: siteOpenGraph(),
  twitter: siteTwitter(),
  metadataBase: new URL(sites.phyloregnum.origin),
  title: {
    default: sites.phyloregnum.fullName,
    template: "%s | RegNum",
  },
  applicationName: "RegNum",
};

/** The header's navy, for the browser's toolbar on phones. */
export const viewport: Viewport = { themeColor: "#04293d" };

const page = css({ display: "flex", flexDirection: "column", minHeight: "100vh" });
const main = css({ flex: "1" });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className={page}>
          <Header signInAvailable={signInAvailable} />
          <main id="main" className={main}>
            {children}
          </main>
          <SiteFooter site="phyloregnum">
            Registration data:{" "}
            <a href="https://creativecommons.org/publicdomain/zero/1.0/" rel="license">
              CC0 1.0
            </a>
          </SiteFooter>
          <JsonLd data={[ORGANIZATION, WEBSITE]} />
        </div>
      </body>
    </html>
  );
}
