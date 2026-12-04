import { css } from "@ispn/ui/css";
import { codeHref, entryName, getToc, type TocEntry } from "@/lib/code";

/**
 * Every row leaves the same space on its left, and an entry with children has its toggle there:
 * an arrow, 24px square at least (WCAG 2.5.8), so all labels line up whether or not their row has
 * one. The toggle is a <summary> of its own, apart from the link: a link inside a <summary> is a
 * link inside a button, which screen readers flatten or announce confusingly.
 */
const GUTTER = "6";

const styles = {
  list: css({
    listStyle: "none",
    margin: "0",
    padding: "0",
    // Nested lists hang from the arrow of their parent row: the guide line runs under its middle.
    "& &": { paddingLeft: "0", marginLeft: "3", borderLeft: "1px solid {colors.border}" },
  }),
  item: css({ position: "relative", marginBlock: "0.5" }),
  details: css({ "&[open] > summary::before": { rotate: "90deg" } }),
  // A row: the link, or the text of an entry without a page.
  label: css({
    display: "block",
    paddingLeft: GUTTER,
    paddingRight: "2",
    paddingBlock: "1",
    borderRadius: "control",
  }),
  link: css({
    color: "text",
    textDecoration: "none",
    _visited: { color: "text" },
    _hover: { background: "surface.tint", color: "link.hover" },
    "&[aria-current=page]": {
      background: "surface.tint",
      color: "brand",
      fontWeight: "600",
      boxShadow: "inset 3px 0 0 {colors.brand}",
    },
  }),
  // Over the row's left space, in line with its first line of text; the children follow below.
  summary: css({
    position: "absolute",
    top: "0",
    left: "0",
    width: GUTTER,
    paddingBlock: "1",
    borderRadius: "control",
    color: "text.muted",
    textAlign: "center",
    cursor: "pointer",
    listStyle: "none",
    "&::-webkit-details-marker": { display: "none" },
    _before: {
      content: '"▸"',
      display: "inline-block",
      fontSize: "xs",
      transition: "rotate 0.15s",
    },
    _hover: { background: "surface.tint", color: "link.hover" },
  }),
  srOnly: css({ srOnly: true }),
};

function EntryText({ entry }: { entry: TocEntry }) {
  return (
    <>
      <strong>{entry.label}</strong>
      {entry.title ? `. ${entry.title}` : null}
    </>
  );
}

function contains(entry: TocEntry, path: string): boolean {
  return entry.path === path || (entry.children ?? []).some((child) => contains(child, path));
}

function Entry({ entry, current }: { entry: TocEntry; current: string }) {
  const isCurrent = entry.path === current;
  return (
    <li className={styles.item}>
      {entry.redirect ? (
        <span className={styles.label}>
          <EntryText entry={entry} />
        </span>
      ) : (
        <a
          className={`${styles.label} ${styles.link}`}
          href={codeHref(entry.path)}
          aria-current={isCurrent ? "page" : undefined}
        >
          <EntryText entry={entry} />
        </a>
      )}
      {entry.children && (
        <details className={styles.details} open={contains(entry, current)}>
          <summary className={styles.summary}>
            <span className={styles.srOnly}>Contents of {entryName(entry)}</span>
          </summary>
          <EntryList entries={entry.children} current={current} />
        </details>
      )}
    </li>
  );
}

function EntryList({ entries, current }: { entries: TocEntry[]; current: string }) {
  return (
    <ul className={styles.list}>
      {entries.map((entry) => (
        <Entry key={entry.path} entry={entry} current={current} />
      ))}
    </ul>
  );
}

/** The Code's table of contents as a navigation tree, opened down to the current page. */
export function CodeNav({ current }: { current: string }) {
  return <EntryList entries={getToc().entries} current={current} />;
}
