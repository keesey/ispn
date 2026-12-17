import "./globals.css";

import { SiteFooter } from "@ispn/ui";
import { css } from "@ispn/ui/css";
import type { Metadata } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import { JsonLd } from "@/components/JsonLd";
import { ORIGIN, ORGANIZATION, WEBSITE } from "@/lib/structuredData";
import { version } from "../../package.json";

export const metadata: Metadata = {
  // Makes canonical and Open Graph URLs absolute.
  metadataBase: new URL(ORIGIN),
  title: {
    default: "International Society for Phylogenetic Nomenclature",
    template: "%s | ISPN",
  },
  description:
    "The International Society for Phylogenetic Nomenclature encourages the development and use of phylogenetic nomenclature and oversees the implementation of a code of rules to govern phylogenetic nomenclature — the PhyloCode.",
  // <meta name="version">: the site's version, from package.json.
  other: { version },
};

// Google Analytics 4 measurement ID for phylonames.org.
const GA_MEASUREMENT_ID = "G-9QLZ5MWT4T";

const page = css({ display: "flex", flexDirection: "column", minHeight: "100vh" });
const main = css({ flex: "1" });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className={page}>
          <Header />
          <main id="main" className={main}>
            {children}
          </main>
          <SiteFooter site="phylonames" />
          <JsonLd data={[ORGANIZATION, WEBSITE]} />
        </div>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}');`}
        </Script>
      </body>
    </html>
  );
}
