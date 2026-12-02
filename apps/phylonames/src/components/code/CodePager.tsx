import { css } from "@ispn/ui/css";
import { codeHref, type TocEntry } from "@/lib/code";

const styles = {
  pager: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", sm: "1fr 1fr" },
    gap: "4",
    maxWidth: "measure",
    marginTop: "12",
    paddingTop: "6",
    borderTop: "1px solid {colors.border}",
    "@media print": { display: "none" },
  }),
  link: css({
    display: "block",
    padding: "4",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    textDecoration: "none",
    _hover: { borderColor: "brand", background: "surface.raised" },
  }),
  next: css({ textAlign: "right", sm: { gridColumn: "2" } }),
  direction: css({ display: "block", color: "text.muted", fontSize: "sm" }),
  name: css({ fontWeight: "600" }),
};

function PagerLink({ entry, rel }: { entry: TocEntry; rel: "prev" | "next" }) {
  return (
    <a
      className={rel === "next" ? `${styles.link} ${styles.next}` : styles.link}
      href={codeHref(entry.path)}
      rel={rel}
    >
      <span className={styles.direction}>{rel === "prev" ? "← Previous" : "Next →"}</span>
      <span className={styles.name}>
        {entry.label}
        {entry.title ? `. ${entry.title}` : null}
      </span>
    </a>
  );
}

/** Links to the previous and next pages of the Code, in reading order. */
export function CodePager({ previous, next }: { previous?: TocEntry; next?: TocEntry }) {
  return (
    <nav className={styles.pager} aria-label="Previous and next pages">
      {previous && <PagerLink entry={previous} rel="prev" />}
      {next && <PagerLink entry={next} rel="next" />}
    </nav>
  );
}
