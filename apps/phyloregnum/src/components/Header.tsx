"use client";

import { SiteHeader } from "@ispn/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The site header, with the current section marked. A client component so it follows the path
 * on navigation within the site (the layout around it does not re-render).
 */
export function Header() {
  return <SiteHeader site="phyloregnum" pathname={usePathname()} linkComponent={Link} />;
}
