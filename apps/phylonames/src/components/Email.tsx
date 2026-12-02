"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * An email address that harvesters reading the HTML do not see as one: the server renders
 * "name at domain", and the browser turns it into a mailto link. (The old site did the same
 * with document.write.)
 *
 * Takes the two halves separately: a client component's props are serialized into the page,
 * so a whole address passed here would appear in the HTML after all.
 */
export function Email({
  user,
  domain,
  className,
}: {
  user: string;
  domain: string;
  className?: string;
}) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  if (!inBrowser) {
    return (
      <span className={className}>
        {user} <span aria-hidden="true">at</span> {domain}
      </span>
    );
  }
  return (
    <a className={className} href={`mailto:${user}@${domain}`}>
      {user}@{domain}
    </a>
  );
}
