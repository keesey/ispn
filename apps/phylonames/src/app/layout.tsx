import "./globals.css";

import { SiteFooter, SiteHeader } from "@ispn/ui";
import { css } from "@ispn/ui/css";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { EmailLinks } from "@/components/EmailLinks";
import { JsonLd } from "@/components/JsonLd";
import { ORIGIN, organization, website } from "@/lib/structuredData";

export const metadata: Metadata = {
  // Makes canonical and Open Graph URLs absolute.
  metadataBase: new URL(ORIGIN),
  title: {
    default: "International Society for Phylogenetic Nomenclature",
    template: "%s | ISPN",
  },
  description:
    "The International Society for Phylogenetic Nomenclature encourages the development and use of phylogenetic nomenclature and oversees the implementation of a code of rules to govern phylogenetic nomenclature — the PhyloCode.",
};

const page = css({ display: "flex", flexDirection: "column", minHeight: "100vh" });
const main = css({ flex: "1" });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className={page}>
          <SiteHeader site="phylonames" linkComponent={Link} />
          <main id="main" className={main}>
            {children}
          </main>
          <SiteFooter site="phylonames" />
          <EmailLinks />
          <JsonLd data={[organization(), website()]} />
        </div>
      </body>
    </html>
  );
}
