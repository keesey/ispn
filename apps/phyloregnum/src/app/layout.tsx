import "./globals.css";

import { SiteFooter, SiteHeader, sites } from "@ispn/ui";
import { css } from "@ispn/ui/css";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  metadataBase: new URL(sites.phyloregnum.origin),
  title: {
    default: "RegNum",
    template: "%s | RegNum",
  },
  description: "RegNum, the registration database for phylogenetic names under the PhyloCode.",
};

const page = css({ display: "flex", flexDirection: "column", minHeight: "100vh" });
const main = css({ flex: "1" });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className={page}>
          <SiteHeader site="phyloregnum" current="regnum" linkComponent={Link} />
          <main id="main" className={main}>
            {children}
          </main>
          <SiteFooter site="phyloregnum" />
        </div>
      </body>
    </html>
  );
}
