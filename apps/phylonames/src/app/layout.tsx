import "@ispn/ui/styles.css";

import { SiteFooter, SiteHeader } from "@ispn/ui";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    default: "International Society for Phylogenetic Nomenclature",
    template: "%s | ISPN",
  },
  description: "The International Society for Phylogenetic Nomenclature and the PhyloCode.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="ispn-page">
          <SiteHeader site="phylonames" linkComponent={Link} />
          <main id="main">{children}</main>
          <SiteFooter site="phylonames" />
        </div>
      </body>
    </html>
  );
}
