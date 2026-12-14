import type { TaxonomicRecord } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { linkRecords } from "@/lib/taxonomic";

/**
 * Badges for the records in taxonomic databases that a species specifier or clade name is, each
 * linked to the record's page: "GBIF", "NCBI". The database's full name and the identifier are in
 * the tooltip and, for screen readers, after the abbreviation.
 */

const styles = {
  list: css({
    display: "flex",
    flexWrap: "wrap",
    gap: "1.5",
    margin: "0",
    padding: "0",
    listStyle: "none",
  }),
  badge: css({
    display: "inline-block",
    paddingInline: "2",
    borderRadius: "full",
    background: "surface.raised",
    boxShadow: "inset 0 0 0 1px {colors.border}",
    fontSize: "xs",
    fontWeight: "600",
    lineHeight: "1.8",
    textDecoration: "none",
  }),
  // Where the record has no page to link to: its namespace has no resolver.
  unlinked: css({ color: "text.muted" }),
  link: css({
    color: "link",
    _hover: { color: "link.hover", boxShadow: "inset 0 0 0 1px {colors.link}" },
    _visited: { color: "link.visited" },
  }),
};

export async function TaxonomicRecords({
  records,
  className,
}: {
  records: TaxonomicRecord[] | undefined;
  className?: string;
}) {
  const linked = await linkRecords(records);
  if (!linked.length) return null;
  return (
    <ul className={cx(styles.list, className)} aria-label="In taxonomic databases">
      {linked.map(({ label, description, href }) => (
        <li key={description}>
          {href ? (
            <a
              href={href}
              rel="external"
              className={cx(styles.badge, styles.link)}
              title={description}
            >
              {label}
              <span className={css({ srOnly: true })}>: {description}</span>
            </a>
          ) : (
            <span className={cx(styles.badge, styles.unlinked)} title={description}>
              {label}
              <span className={css({ srOnly: true })}>: {description}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
