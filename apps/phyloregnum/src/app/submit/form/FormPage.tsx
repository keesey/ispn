import type { NameRegistration } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { container, note } from "@ispn/ui/recipes";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Provisions } from "@/components/Provisions";
import { listTaxonomicNamespaces } from "@/lib/taxonomic";
import { SubmissionForm } from "./SubmissionForm";
import { TaxonomicNamespaces } from "./taxonomic";

const styles = {
  page: css({ paddingBlock: "12" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "4", maxWidth: "measure", color: "text.muted" }),
  message: css({ marginTop: "6", maxWidth: "measure" }),
};

/**
 * The registration as the form in the browser gets it: without who changed its status or
 * annotated it (PRIVATE), as reviewers and administrators are not named to submitters.
 */
function forBrowser(r: NameRegistration): NameRegistration {
  return {
    ...r,
    history: r.history.map((e) => ({ ...e, by: "" })),
    annotations: r.annotations.map((a) => ({ ...a, by: "" })),
  };
}

/** The submission form with its page around it, for a new registration or a saved one. */
export async function FormPage({ registration: r }: { registration: NameRegistration }) {
  const namespaces = await listTaxonomicNamespaces();
  const returned = r.status === "returned" ? r.history.at(-1) : undefined;
  return (
    <div className={cx(container(), styles.page)}>
      <Breadcrumbs items={[{ href: "/submit", label: "Your registrations" }]} />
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
      <TaxonomicNamespaces namespaces={namespaces}>
        <SubmissionForm initial={forBrowser(r)} />
      </TaxonomicNamespaces>
    </div>
  );
}
