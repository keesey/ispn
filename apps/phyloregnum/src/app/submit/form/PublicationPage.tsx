import type { NameRegistration } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import Link from "next/link";
import { Provisions } from "@/components/Provisions";
import { recordPath } from "@/lib/records";
import { PublicationForm } from "./PublicationForm";

const styles = {
  page: css({ paddingBlock: "12" }),
  crumbs: css({ color: "text.muted", fontSize: "sm" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "4", maxWidth: "measure", color: "text.muted" }),
};

/** A registered name's page for its submitter: only its publication can still change. */
export function PublicationPage({ registration: r }: { registration: NameRegistration }) {
  return (
    <div className={cx(container(), styles.page)}>
      <p className={styles.crumbs}>
        <Link href="/submit">Your registrations</Link>
      </p>
      <h1 className={styles.title}>
        Publication of <i>{r.name.spelling}</i>
      </h1>
      <p className={styles.lede}>
        <Provisions
          text={`This name is registered${r.number ? ` with temporary number ${r.number.value}` : ""}. Add the work that establishes it once it is accepted or published, and correct it as needed. The rest of the registration was reviewed and can't be changed here. The number becomes permanent once the work is published and reviewers confirm its definition matches the registered one (Art. 8.1).`}
        />
        {r.number && (
          <>
            {" "}
            <Link href={recordPath({ number: r.number.value, name: r.name.spelling })}>
              View record
            </Link>
          </>
        )}
      </p>
      <PublicationForm id={r.id} initial={r.publication} />
    </div>
  );
}
