import type { TaxonomicRecord } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { linkRecords } from "@/lib/taxonomic";
import { LinkBadge } from "./LinkBadge";

/**
 * Badges for the records in taxonomic databases that a species specifier or preexisting name is, each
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
          <LinkBadge href={href} title={description} srText={`: ${description}`}>
            {label}
          </LinkBadge>
        </li>
      ))}
    </ul>
  );
}
