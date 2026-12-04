import type { NameRegistration } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { container, note } from "@ispn/ui/recipes";
import Link from "next/link";
import { Provisions } from "@/components/Provisions";
import { SubmissionForm } from "./SubmissionForm";

const styles = {
  page: css({ paddingBlock: "12" }),
  crumbs: css({ color: "text.muted", fontSize: "sm" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "4", maxWidth: "measure", color: "text.muted" }),
  message: css({ marginTop: "6", maxWidth: "measure" }),
};

/** The submission form with its page around it, for a new registration or a saved one. */
export function FormPage({ registration: r }: { registration: NameRegistration }) {
  const returned = r.status === "returned" ? r.history.at(-1) : undefined;
  return (
    <div className={cx(container(), styles.page)}>
      <p className={styles.crumbs}>
        <Link href="/submit">Your registrations</Link>
      </p>
      <h1 className={styles.title}>
        {r.id && r.name.spelling ? (
          <>
            Registering <i>{r.name.spelling}</i>
          </>
        ) : r.id ? (
          "Registering a name"
        ) : (
          "Register a name"
        )}
      </h1>
      <p className={styles.lede}>
        <Provisions text="Fields marked * are required by the PhyloCode (Art. 8, App. A). Save your draft at any time and come back to it." />
      </p>
      {returned && (
        <aside className={cx(note(), styles.message)}>
          <strong>Returned for changes.</strong> {returned.comment}
        </aside>
      )}
      <SubmissionForm initial={r} />
    </div>
  );
}
