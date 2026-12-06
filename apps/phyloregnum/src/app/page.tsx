import { hrefFrom, RegNumMark } from "@ispn/ui";
import { css } from "@ispn/ui/css";
import { card, container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { DESCRIPTION, pageMetadata } from "@/lib/pageMetadata";
import { listRecords } from "@/lib/records";

/** Rebuilt in the background at most hourly, so changes in the database appear. */
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({ description: DESCRIPTION, path: "/" });

const styles = {
  section: css({ paddingBlock: "12" }),
  column: css({ maxWidth: "measure" }),
  // The eyebrow, title, badge and description, with the logo beside them, as tall as all four.
  // Full width, so the logo's right edge lines up with the cards'; the text keeps to a readable
  // measure.
  intro: css({ display: "flex", alignItems: "stretch", justifyContent: "space-between", gap: "8" }),
  heading: css({
    flex: "0 1 auto",
    maxWidth: "measure",
    "& > *": { marginBlock: "0" },
    "& > * + *": { marginTop: "3" },
  }),
  // A stretched flex item, so it is as tall as the header; its width is fixed, as the text's
  // wrapping (and so the height) depends on it. The mark fits that box at its own proportions,
  // flush right: the box is wider than the header is tall, so the mark spans the full height.
  // In the heading color (the mark uses currentColor). Left out on phones, where the site header
  // already shows it.
  logo: css({
    display: { base: "none", sm: "block" },
    flex: "none",
    width: { sm: "40", md: "56" },
    color: "heading",
    // Positioned, so the mark fills the box without making the header any taller.
    position: "relative",
    "& svg": { position: "absolute", inset: "0", width: "full", height: "full" },
  }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ textStyle: "title", color: "heading" }),
  // The new RegNum is a preview until the registration database moves here.
  beta: css({
    display: "inline-block",
    paddingInline: "2.5",
    paddingBlock: "0.5",
    borderRadius: "full",
    background: "surface.tint",
    color: "brand",
    fontSize: "sm",
    fontWeight: "600",
  }),
  lede: css({ textStyle: "lede", color: "text.muted" }),
  search: css({ marginTop: "8" }),
  // As on the ISPN home page: a card for each thing people come to do.
  cards: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", lg: "repeat(3, 1fr)" },
    gap: "6",
    marginTop: "12",
  }),
};

const phylonames = (path: string) => hrefFrom("phyloregnum", "phylonames", path);

const ISPN = <abbr title="International Society for Phylogenetic Nomenclature">ISPN</abbr>;

export default async function HomePage() {
  const count = (await listRecords()).length;
  return (
    <section className={styles.section}>
      <div className={container()}>
        <header className={styles.intro}>
          <div className={styles.heading}>
            <p className={styles.eyebrow}>Registration database</p>
            <h1 className={styles.title}>RegNum</h1>
            <p>
              <span className={styles.beta}>Version 2.0 beta</span>
            </p>
            <p className={styles.lede}>
              RegNum is the official repository of phylogenetically-defined clade names governed by
              the rules of the{" "}
              <a href={phylonames("/code")}>
                <cite>International Code of Phylogenetic Nomenclature</cite>
              </a>
              .
            </p>
          </div>
          <div className={styles.logo}>
            <RegNumMark preserveAspectRatio="xMaxYMid meet" />
          </div>
        </header>
        <div className={styles.column}>
          <SearchForm className={styles.search} />
        </div>

        <div className={styles.cards}>
          <article className={card({ accent: true })}>
            <h2>
              <a href={phylonames("/membership")}>Join the {ISPN}</a>
            </h2>
            <p>
              The <a href={phylonames("/")}>International Society for Phylogenetic Nomenclature</a>{" "}
              encourages the development and use of phylogenetic nomenclature and oversees the
              implementation of the{" "}
              <a href={phylonames("/code")}>
                <cite>International Code of Phylogenetic Nomenclature</cite>
              </a>
              .
            </p>
          </article>
          <article className={card({ accent: true })}>
            <h2>
              <Link href="/names">Browse Names</Link>
            </h2>
            <p>
              {count.toLocaleString("en")} clade names registered under the{" "}
              <a href={phylonames("/code")}>
                <cite>International Code of Phylogenetic Nomenclature</cite>
              </a>
              , each with its definition, specifiers, and reference phylogenies.
            </p>
          </article>
          <article className={card({ accent: true })}>
            <h2>
              <Link href="/guide">Register a Name</Link>
            </h2>
            <p>
              Read the <Link href="/guide">requirements for phylogenetically defined names</Link>,
              then <Link href="/account">create an account</Link> to submit clade names for review.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
