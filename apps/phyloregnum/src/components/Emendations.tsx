import type { EmendationRegistration, RegistrationStatus } from "@ispn/regnum-schema";
import { css } from "@ispn/ui/css";
import { Citation } from "./Citation";
import { Inline } from "./Inline";
import { specifierList } from "./Specifiers";

const styles = {
  // Quoted like the definition it emends, but smaller, as it sits in the field list.
  text: css({
    marginBlock: "2",
    marginInline: "0",
    paddingInlineStart: "4",
    borderInlineStart: "3px solid {colors.brand}",
    fontFamily: "serif",
    fontSize: "lg",
    lineHeight: "1.5",
    "& p": { margin: "0" },
  }),
  clause: css({ marginTop: "2" }),
  clauseLabel: css({
    color: "text.muted",
    fontFamily: "sans",
    fontSize: "sm",
    fontWeight: "600",
  }),
};

/** A status other than published, as it reads after the emendation. */
const STATUS_NOTES: Partial<Record<RegistrationStatus, string>> = {
  draft: "draft",
  submitted: "submitted",
  returned: "returned to its authors",
  registered: "not yet published",
  rejected: "rejected",
  withdrawn: "withdrawn",
};

/**
 * Emendations of a definition, each with its kind, registration number, the emended definition
 * and its publication: "Restricted emendation, RegNum 812, not yet published." (Arts. 15.8–15.14).
 * Field-list items, for the Definition section's list.
 */
export function Emendations({ emendations }: { emendations: EmendationRegistration[] }) {
  if (!emendations.length) return null;
  return (
    <>
      <dt>{emendations.length === 1 ? "Emendation" : "Emendations"}</dt>
      <dd>
        <ul className={specifierList}>
          {emendations.map((e) => {
            const note = STATUS_NOTES[e.status];
            const { text, qualifyingClause } = e.definition;
            return (
              <li key={e.id}>
                {e.emendationType === "restricted" ? "Restricted" : "Unrestricted"} emendation
                {e.number && `, RegNum ${e.number.value}`}
                {note && `, ${note}`}.
                {(text || qualifyingClause) && (
                  // With its qualifying clause, part of the definition (Art. 11.12).
                  <blockquote className={styles.text}>
                    {text && (
                      <p>
                        <Inline text={text} />
                      </p>
                    )}
                    {qualifyingClause && (
                      <div className={text ? styles.clause : undefined}>
                        <p className={styles.clauseLabel}>Qualifying clause</p>
                        <p>
                          <Inline text={qualifyingClause} />
                        </p>
                      </div>
                    )}
                  </blockquote>
                )}
                {e.publication && (
                  <div>
                    <Citation publication={e.publication} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </dd>
    </>
  );
}
