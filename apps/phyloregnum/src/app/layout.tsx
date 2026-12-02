import "@ispn/ui/styles.css";

import { SiteFooter, SiteHeader } from "@ispn/ui";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    default: "RegNum",
    template: "%s | RegNum",
  },
  description: "RegNum, the registration database for phylogenetic names under the PhyloCode.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="ispn-page">
          <SiteHeader site="phyloregnum" current="regnum" linkComponent={Link} />
          <main id="main">{children}</main>
          <SiteFooter site="phyloregnum" />
        </div>
      </body>
    </html>
  );
}
