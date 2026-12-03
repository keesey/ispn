import { hrefFrom, RegNumMark } from "@ispn/ui";
import { css, cx } from "@ispn/ui/css";
import { container, note, prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { DESCRIPTION, pageMetadata } from "@/lib/pageMetadata";
import { listRecords } from "@/lib/records";

export const metadata: Metadata = pageMetadata({ description: DESCRIPTION, path: "/" });

const styles = {
  section: css({ paddingBlock: "12" }),
  column: css({ maxWidth: "measure" }),
  // The eyebrow and title, with the logo level with them at the right.
  intro: css({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "6",
    marginBottom: "8",
  }),
  heading: css({ "& > *": { marginBlock: "0" }, "& > * + *": { marginTop: "3" } }),
  // As tall as the eyebrow and title, in the heading color (the mark uses currentColor). Left
  // out on phones, where the header already shows it.
  logo: css({
    display: { base: "none", sm: "block" },
    flex: "none",
    height: "20",
    width: "auto",
    color: "heading",
  }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ textStyle: "title", color: "heading" }),
  search: css({ marginBottom: "8" }),
  preview: css({ marginTop: "8" }),
};

const phylonames = (path: string) => hrefFrom("phyloregnum", "phylonames", path);

/** Until accounts move here, sign-up stays on the current RegNum application. */
const SIGN_UP = "https://www.phyloregnum.org/signup";

export default function HomePage() {
  return (
    <section className={styles.section}>
      <div className={container()}>
        <div className={styles.column}>
          <header className={styles.intro}>
            <div className={styles.heading}>
              <p className={styles.eyebrow}>Registration database</p>
              <h1 className={styles.title}>RegNum</h1>
            </div>
            <RegNumMark className={styles.logo} />
          </header>
          <SearchForm className={styles.search} />
          <div className={prose()}>
            <p>
              RegNum is the official repository of phylogenetic clade names generated according to
              the rules of the{" "}
              <a href={phylonames("/code")}>
                <cite>PhyloCode</cite>
              </a>
              .
            </p>
            <p>
              The <a href={phylonames("/")}>International Society for Phylogenetic Nomenclature</a>{" "}
              (<abbr title="International Society for Phylogenetic Nomenclature">ISPN</abbr>){" "}
              encourages the development and use of phylogenetic nomenclature and oversees the
              implementation of the <cite>PhyloCode</cite>. Please consider{" "}
              <a href={phylonames("/membership")}>
                joining the{" "}
                <abbr title="International Society for Phylogenetic Nomenclature">ISPN</abbr>
              </a>
              .
            </p>
            <p>
              If you are interested in submitting clade names for review, you may{" "}
              <a href={SIGN_UP}>register for an account</a>. You may also review a{" "}
              <Link href="/guide">
                guide to the requirements for phylogenetically defined names
              </Link>
              .
            </p>
            <aside className={cx(note(), styles.preview)}>
              <strong>Under construction</strong>
              <p>
                This is the new version of RegNum. Browse the{" "}
                <Link href="/names">{listRecords().length} registered names</Link> or search them
                above; the public API will follow.
              </p>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
