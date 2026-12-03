import { css } from "@ispn/ui/css";
import { container, note, prose } from "@ispn/ui/recipes";
import Link from "next/link";
import { listRecords } from "@/lib/records";

const styles = {
  section: css({ paddingBlock: "12" }),
  intro: css({
    maxWidth: "measure",
    marginBottom: "8",
    "& > *": { marginBlock: "0" },
    "& > * + *": { marginTop: "3" },
  }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ textStyle: "title", color: "heading" }),
  lede: css({ textStyle: "lede", color: "text.muted", fontFamily: "serif" }),
};

export default function HomePage() {
  return (
    <section className={styles.section}>
      <div className={container()}>
        <header className={styles.intro}>
          <p className={styles.eyebrow}>Registration database</p>
          <h1 className={styles.title}>RegNum</h1>
          <p className={styles.lede}>
            The registration database for clade names established under the <cite>PhyloCode</cite>.
          </p>
        </header>
        <div className={prose()}>
          <aside className={note()}>
            <strong>Under construction</strong>
            <p>
              This is the new version of RegNum. Browse the{" "}
              <Link href="/names">{listRecords().length} registered names</Link>; search and the
              public API will follow.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
