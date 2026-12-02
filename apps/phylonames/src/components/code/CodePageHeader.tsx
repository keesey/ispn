import { css } from "@ispn/ui/css";
import { codeHref, entryName, getToc, type TocEntry } from "@/lib/code";

const styles = {
  header: css({
    marginBottom: "8",
    paddingBottom: "6",
    borderBottom: "1px solid {colors.border}",
    "& > *": { marginBlock: "0" },
    "& > * + *": { marginTop: "2" },
  }),
  crumbs: css({
    display: "flex",
    flexWrap: "wrap",
    gap: "2",
    margin: "0",
    padding: "0",
    listStyle: "none",
    color: "text.muted",
    fontSize: "sm",
    "& li + li::before": { content: '"›"', marginRight: "2", color: "border.strong" },
  }),
  title: css({ textStyle: "title", color: "heading" }),
};

/** Breadcrumbs through the Code's divisions and chapters, and the page title. */
export function CodePageHeader({ entry, ancestors }: { entry: TocEntry; ancestors: TocEntry[] }) {
  return (
    <header className={styles.header}>
      <nav aria-label="Breadcrumb">
        <ol className={styles.crumbs}>
          <li>
            <a href={codeHref("")}>
              <cite>{getToc().shortTitle}</cite>
            </a>
          </li>
          {ancestors.map((ancestor) => (
            <li key={ancestor.path}>{entryName(ancestor)}</li>
          ))}
        </ol>
      </nav>
      <h1 className={styles.title}>{entryName(entry)}</h1>
    </header>
  );
}
