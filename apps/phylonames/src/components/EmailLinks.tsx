"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Turns the masked email addresses in Markdown text ("cantino at ohio.edu", rendered by
 * lib/society with the halves in data attributes) into mailto links, once the page is in the
 * browser. Runs again on each navigation, since client-side navigation renders new text.
 *
 * Safe alongside React: the spans sit inside dangerouslySetInnerHTML content, which React does
 * not reconcile.
 */
export function EmailLinks() {
  const pathname = usePathname();
  useEffect(() => {
    for (const span of document.querySelectorAll<HTMLElement>("span[data-email-user]")) {
      const address = `${span.dataset.emailUser}@${span.dataset.emailDomain}`;
      const link = document.createElement("a");
      link.href = `mailto:${address}`;
      link.textContent = address;
      span.replaceWith(link);
    }
  }, [pathname]);
  return null;
}
