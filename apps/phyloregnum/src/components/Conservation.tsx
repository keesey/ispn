import type { ConservationStatus, RegistrationRef } from "@ispn/regnum-schema";
import Link from "next/link";
import { findRecord, findRecordById, recordPath } from "@/lib/records";
import { Badge } from "./Badge";
import { Citation } from "./Citation";
import { Provisions } from "./Provisions";
import { specifierList } from "./Specifiers";

/** "Conserved" or "Suppressed" beside a name (Arts. 15.2–15.7). */
export function ConservationBadge({
  conservation,
  className,
}: {
  conservation: ConservationStatus;
  className?: string;
}) {
  return conservation.status === "conserved" ? (
    <Badge tone="success" className={className} title="Conserved by the CPN">
      Conserved
    </Badge>
  ) : (
    <Badge
      tone="warning"
      className={className}
      title={
        conservation.conditional ? "Conditionally suppressed by the CPN" : "Suppressed by the CPN"
      }
    >
      {conservation.conditional ? "Conditionally suppressed" : "Suppressed"}
    </Badge>
  );
}

/** Another name, linked to its page if it has a public one. */
async function OtherName({ id, number }: RegistrationRef) {
  const record = (await findRecordById(id)) ?? (number ? await findRecord(number) : undefined);
  return (
    <li>
      <em>
        {record ? <Link href={recordPath(record)}>{record.name}</Link> : `No. ${number ?? "?"}`}
      </em>
    </li>
  );
}

/**
 * The CPN's decision and the names it is conserved against or suppressed in favor of
 * (Arts. 15.3, 22.7). The field-list classes come from RecordSections, to line up with its fields.
 */
export function ConservationFields({
  conservation,
  fieldsClassName,
}: {
  conservation: ConservationStatus;
  fieldsClassName: string;
}) {
  const { status, conditional, relativeTo, decision } = conservation;
  const conserved = status === "conserved";
  return (
    <>
      <p>
        <Provisions
          text={
            conserved
              ? "This name has been conserved by the Committee on Phylogenetic Nomenclature (Arts. 15.2–15.7)."
              : conditional
                ? "This name has been conditionally suppressed by the Committee on Phylogenetic Nomenclature: it is suppressed only while it is considered a synonym of the name it is suppressed in favor of (Art. 15.4)."
                : "This name has been suppressed by the Committee on Phylogenetic Nomenclature (Arts. 15.2–15.7)."
          }
        />
      </p>
      <dl className={fieldsClassName}>
        {relativeTo.length > 0 && (
          <>
            <dt>{conserved ? "Conserved against" : "Suppressed in favor of"}</dt>
            <dd>
              <ul className={specifierList}>
                {relativeTo.map((ref, i) => (
                  <OtherName key={ref.id || i} {...ref} />
                ))}
              </ul>
            </dd>
          </>
        )}
        {(decision.title || decision.authors.length > 0) && (
          <>
            <dt>Decision</dt>
            <dd>
              <Citation publication={decision} />
            </dd>
          </>
        )}
      </dl>
    </>
  );
}
