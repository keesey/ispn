import { css } from "@ispn/ui/css";
import Link from "next/link";

const styles = {
  list: css({
    display: "flex",
    flexWrap: "wrap",
    columnGap: "2",
    margin: "0",
    padding: "0",
    listStyle: "none",
    color: "text.muted",
    fontSize: "sm",
    // The separator is decoration, drawn by CSS and hidden from screen readers by its alt text.
    "& li + li::before": {
      content: '"›" / ""',
      marginRight: "2",
      color: "text.muted",
    },
  }),
};

/** The pages above this one, as a breadcrumb trail of links. */
export function Breadcrumbs({ items }: { items: { href: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className={styles.list}>
        {items.map(({ href, label }) => (
          <li key={href}>
            <Link href={href}>{label}</Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
