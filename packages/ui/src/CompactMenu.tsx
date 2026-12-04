"use client";

import { useRef, type ReactNode } from "react";

/**
 * The site header's menu on small screens: a disclosure that Escape closes, returning focus to its
 * toggle. A client component of its own, so SiteHeader can still be rendered anywhere.
 */
export function CompactMenu({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  return (
    <details
      ref={menu}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !menu.current?.open) return;
        menu.current.open = false;
        menu.current.querySelector("summary")?.focus();
      }}
    >
      <summary>Menu</summary>
      {children}
    </details>
  );
}
