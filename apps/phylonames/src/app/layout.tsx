import type { Metadata } from "next";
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
      <body>{children}</body>
    </html>
  );
}
