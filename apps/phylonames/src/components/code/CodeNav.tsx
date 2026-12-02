import { css } from "@ispn/ui/css";
import { codeHref, getToc, type TocEntry } from "@/lib/code";

const styles = {
  list: css({
    listStyle: "none",
    margin: "0",
    padding: "0",
    // Nested lists hang from the arrow of their parent row: the guide line runs under it.
    "& &": { paddingLeft: "0", marginLeft: "2.5", borderLeft: "1px solid {colors.border}" },
  }),
  item: css({ marginBlock: "0.5" }),
  // Every row leaves the same space on its left (paddingLeft "5"), and a folder's arrow sits in
  // that space, so all labels line up whether or not their row has an arrow.
  link: css({
    display: "block",
    paddingLeft: "5",
    paddingRight: "2",
    paddingBlock: "1",
    borderRadius: "control",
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
  details: css({ "&[open] > summary::before": { rotate: "90deg" } }),
  summary: css({
    display: "flex",
    alignItems: "baseline",
    gap: "1",
    paddingLeft: "5",
    paddingRight: "2",
    paddingBlock: "1",
    borderRadius: "control",
    cursor: "pointer",
    listStyle: "none",
    "&::-webkit-details-marker": { display: "none" },
    _before: {
      content: '"▸"',
      flexShrink: "0",
      // Back into the row's left space: 16px back, 12px wide, then the 4px gap.
      marginLeft: "-4",
      width: "3",
      textAlign: "center",
      color: "text.muted",
      fontSize: "xs",
      transition: "rotate 0.15s",
    },
    _hover: { background: "surface.tint" },
    "& > a": { padding: "0", flex: "1" },
    // When the current page has children (e.g. the Preface), mark the whole row, so the bar sits
    // at its left edge, before the arrow, like the other current entries. On the link itself it
    // would fall between the arrow and the text.
    "&:has(> a[aria-current=page])": {
      background: "surface.tint",
      boxShadow: "inset 3px 0 0 {colors.brand}",
    },
    "& > a[aria-current=page]": { background: "transparent", boxShadow: "none" },
  }),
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
  const link = entry.redirect ? (
    <span>
      <EntryText entry={entry} />
    </span>
  ) : (
    <a
      className={styles.link}
      href={codeHref(entry.path)}
      aria-current={isCurrent ? "page" : undefined}
    >
      <EntryText entry={entry} />
    </a>
  );

  if (!entry.children) {
    return <li className={styles.item}>{link}</li>;
  }
  return (
    <li className={styles.item}>
      <details className={styles.details} open={contains(entry, current)}>
        <summary className={styles.summary}>{link}</summary>
        <EntryList entries={entry.children} current={current} />
      </details>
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
