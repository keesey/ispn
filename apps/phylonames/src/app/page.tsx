import { PhyloCodeLogo } from "@ispn/ui";
import { css, cx } from "@ispn/ui/css";
import { button, card, container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { FeaturedNews } from "@/components/FeaturedNews";
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata: Metadata = pageMetadata({
  description:
    "The International Society for Phylogenetic Nomenclature encourages the development and use of phylogenetic nomenclature and oversees the implementation of a code of rules to govern phylogenetic nomenclature — the PhyloCode.",
  path: "/",
});

const styles = {
  section: css({ paddingBlock: "12" }),
  sectionAfter: css({ paddingBottom: "12" }),
  hero: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", md: "3fr 2fr" },
    alignItems: "center",
    gap: "10",
  }),
  stack: css({ "& > *": { marginBlock: "0" }, "& > * + *": { marginTop: "4" } }),
  title: css({ textStyle: "title", color: "heading" }),
  lede: css({ textStyle: "lede", color: "text.muted" }),
  actions: css({ display: "flex", flexWrap: "wrap", gap: "3" }),
  logo: css({ width: "full", maxWidth: "sm", justifySelf: "center" }),
  cards: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", lg: "repeat(3, 1fr)" },
    gap: "6",
  }),
};

export default function HomePage() {
  return (
    <>
      <section className={styles.section}>
        <div className={cx(container(), styles.hero)}>
          <div className={styles.stack}>
            <h1 className={styles.title}>
              The International Society for Phylogenetic Nomenclature
            </h1>
            <h2 className={styles.lede}>
              The <abbr title="International Society for Phylogenetic Nomenclature">ISPN</abbr>{" "}
              encourages the development and use of phylogenetic nomenclature and oversees the
              implementation of a code of rules to govern phylogenetic nomenclature — the{" "}
              <cite>PhyloCode</cite>.
            </h2>
            <p className={styles.actions}>
              <Link className={button()} href="/code">
                Read the <cite>PhyloCode</cite>
              </Link>
              <Link className={button({ variant: "secondary" })} href="/membership">
                Become a member
              </Link>
            </p>
          </div>
          <PhyloCodeLogo className={styles.logo} />
        </div>
      </section>

      <section className={styles.sectionAfter}>
        <div className={cx(container(), styles.cards)}>
          <article className={card({ accent: true })}>
            <h2>
              <Link href="/code">The PhyloCode</Link>
            </h2>
            <p>
              <cite>The International Code of Phylogenetic Nomenclature</cite> is a precise,
              coherent system for naming clades.
            </p>
          </article>
          <article className={card({ accent: true })}>
            <h2>
              <a href="https://www.phyloregnum.org/">RegNum</a>
            </h2>
            <p>
              The registration database is a repository of clade names maintained under the auspices
              of the <abbr title="International Society for Phylogenetic Nomenclature">ISPN</abbr>.
            </p>
          </article>
          <article className={card({ accent: true })}>
            <h2>
              <a href="https://mapress.com/bpn">The Bulletin</a>
            </h2>
            <p>
              <cite>The Bulletin of Phylogenetic Nomenclature</cite> is a peer-reviewed journal of
              the <abbr title="International Society for Phylogenetic Nomenclature">ISPN</abbr> that
              aims to publish articles essential to the operation of the <cite>PhyloCode</cite>.
            </p>
          </article>
        </div>
      </section>

      <FeaturedNews />
    </>
  );
}
