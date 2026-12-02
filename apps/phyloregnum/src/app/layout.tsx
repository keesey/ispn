import type { Metadata } from "next";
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
      <body>{children}</body>
    </html>
  );
}
