import {
  isWebUrl,
  linkedRecord,
  type ExternalLink,
  type Specifier as SpecifierData,
  type TaxonomicRecord,
} from "@ispn/regnum-schema";
import { css } from "@ispn/ui/css";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { findRecord, findRecordById, recordPath } from "@/lib/records";
import { CodeBadge } from "./CodeName";
import { Inline } from "./Inline";
import { TaxonomicRecords } from "./TaxonomicRecords";

/** Specifiers as list items, shared by the name pages and the review pages. */

const styles = {
  muted: css({ color: "text.muted", fontSize: "sm" }),
  records: css({ marginTop: "1" }),
  // Subtle badges for a specifier's role and whether it is extant.
  tags: css({ display: "inline-flex", gap: "1", marginInlineStart: "2", verticalAlign: "0.1em" }),
  // The code's badge, set beside the name like the tags.
  code: css({ marginInlineStart: "2", verticalAlign: "0.1em" }),
  tag: css({
    paddingInline: "1.5",
    borderRadius: "control",
    boxShadow: "inset 0 0 0 1px {colors.border}",
    color: "text.muted",
    fontSize: "xs",
    lineHeight: "1.6",
  }),
};

/** A list of specifiers flush with the other values in a field list: no indent or bullets. */
export const specifierList = css({
  margin: "0",
  padding: "0",
  listStyle: "none",
  // Its own items only, not the lists inside them (TaxonomicRecords).
  "& > li + li": { marginTop: "3" },
});

/** A specifier's role (Art. 11.2) and, for crown clades, whether it is extant (Art. 9.9). */
function Tags({ specifier }: { specifier: SpecifierData }) {
  const tags = [
    specifier.role,
    specifier.extant === undefined ? undefined : specifier.extant ? "extant" : "extinct",
  ].filter(Boolean);
  return (
    <span className={styles.tags}>
      {/* The tags are boxes beside the name; to a screen reader, a list in parentheses. */}
      {tags.map((tag, i) => (
        <span key={tag} className={styles.tag}>
          <span className={css({ srOnly: true })}>{i === 0 ? " (" : ", "}</span>
          {tag}
          {i === tags.length - 1 && <span className={css({ srOnly: true })}>)</span>}
        </span>
      ))}
    </span>
  );
}

const LINK_SOURCES: Record<ExternalLink["source"], string> = {
  ncbi: "NCBI",
  gbif: "GBIF",
  pbdb: "PBDB",
  otl: "Open Tree",
  treebase: "TreeBASE",
  ubio: "uBio",
  other: "Web",
};

/** The old RegNum's links, less those its taxonomic records now stand for. */
function Links({ links, records = [] }: { links: ExternalLink[]; records?: TaxonomicRecord[] }) {
  const recorded = new Set(records.map((r) => `${r.database}/${r.namespace}/${r.id}`));
  const shown = links.filter((link) => {
    const r = linkedRecord(link);
    if (r && recorded.has(`${r.database}/${r.namespace}/${r.id}`)) return false;
    return link.source !== "other" || link.url;
  });
  if (!shown.length) return null;
  return (
    <div className={styles.muted}>
      {shown.map((link, i) => {
        const label =
          link.source === "other" ? "Web" : `${LINK_SOURCES[link.source]} ${link.id ?? ""}`;
        return (
          <Fragment key={i}>
            {i > 0 && " · "}
            {/* uBio has shut down, so its identifiers are shown without links. */}
            {link.url && link.source !== "ubio" && isWebUrl(link.url) ? (
              <a href={link.url}>{label}</a>
            ) : (
              label
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

/**
 * A species name with its authority and code: "_Agama agama_ (Linnaeus 1758) [ICZN]", the code a
 * link badge to its text. The authority is in parentheses when the name is not in its original
 * combination.
 */
export function SpeciesName({
  name,
  authors,
  year,
  parenthetical,
  code,
}: {
  name: string;
  authors: string;
  year: string;
  parenthetical?: boolean;
  code?: string;
}) {
  const cited = [authors, year].filter(Boolean).join(" ");
  const authority = parenthetical && cited ? `(${cited})` : cited;
  return (
    <>
      <Inline text={name} />
      {authority && ` ${authority}`}
      {code && <CodeBadge code={code} className={styles.code} />}
    </>
  );
}

export function Specifier({ specifier }: { specifier: SpecifierData }) {
  let main: ReactNode;
  let detail: string | undefined;
  switch (specifier.kind) {
    case "species":
      main = <SpeciesName {...specifier} />;
      break;
    case "specimen":
      main = specifier.typifies ? (
        <>
          {specifier.typifies.typeKind ?? "Type specimen"} of{" "}
          <SpeciesName {...specifier.typifies} />
        </>
      ) : (
        <>Specimen {[specifier.repository, specifier.collectionData].filter(Boolean).join(" ")}</>
      );
      detail = specifier.description;
      break;
    case "apomorphy":
      main = (
        <>
          Apomorphy: <Inline text={specifier.name ?? specifier.description} />
        </>
      );
      if (specifier.name && specifier.description !== specifier.name)
        detail = specifier.description;
      break;
  }
  return (
    <li>
      {main}
      <Tags specifier={specifier} />
      {detail && (
        <div className={styles.muted}>
          <Inline text={detail} />
        </div>
      )}
      {specifier.kind === "species" && (
        <TaxonomicRecords records={specifier.taxonomicRecords} className={styles.records} />
      )}
      <Links
        links={specifier.links}
        records={specifier.kind === "species" ? specifier.taxonomicRecords : undefined}
      />
    </li>
  );
}

/** A total clade's specifier: the crown clade, itself a registered name (Arts. 9.10, 10.4). */
export async function CrownClade({ id, number }: { id: string; number?: number }) {
  const crown = (await findRecordById(id)) ?? (number ? await findRecord(number) : undefined);
  return (
    <li>
      Crown clade{" "}
      <em>{crown ? <Link href={recordPath(crown)}>{crown.name}</Link> : `no. ${number ?? "?"}`}</em>
    </li>
  );
}
