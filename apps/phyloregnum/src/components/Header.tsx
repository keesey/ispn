"use client";

import { navs, SiteHeader, type NavItem } from "@ispn/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The site header, with the current section marked. A client component so it follows the path
 * on navigation within the site (the layout around it does not re-render).
 *
 * Sign In goes to this site's sign-in where it is configured, and otherwise to the current RegNum
 * application, which still holds the accounts.
 */
export function Header({ signInAvailable }: { signInAvailable: boolean }) {
  const items: readonly NavItem[] = signInAvailable
    ? navs.phyloregnum.map((item) =>
        item.key === "signIn"
          ? { key: item.key, label: item.label, site: "phyloregnum", path: "/sign-in" }
          : item,
      )
    : navs.phyloregnum;
  return (
    <SiteHeader site="phyloregnum" pathname={usePathname()} linkComponent={Link} items={items} />
  );
}
