import { hrefFrom } from "@ispn/ui";
import { css, cx } from "@ispn/ui/css";
import { container, prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { CodeLink as C } from "@/components/CodeLink";
import { JsonLd } from "@/components/JsonLd";
import { pageMetadata } from "@/lib/pageMetadata";
import { absolute, ORGANIZATION_ID } from "@/lib/structuredData";
import type { Article } from "schema-dts";
import { findRecord, recordPath } from "@/lib/records";

/** Rebuilt in the background at most hourly, so changes in the database appear. */
export const revalidate = 3600;

/**
 * "A Brief Guide to Establishing Phylogenetically Defined Names under the PhyloCode", by
 * Cantino, de Queiroz and Cellinese, converted from the PDF in FLMNH's regnum-documentation
 * repository. References to the Code link to the paragraphs they cite.
 */

const TITLE = "A Brief Guide to Establishing Phylogenetically Defined Names";

const DESCRIPTION =
  "A checklist of what the PhyloCode requires to establish a clade name: the publication, the protologue, the name, its phylogenetic definition, and registration in RegNum.";

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/guide",
});

const AUTHORS = ["Philip D. Cantino", "Kevin de Queiroz", "Nico Cellinese"];

const STRUCTURED_DATA: Article = {
  "@type": "Article",
  headline: `${TITLE} under the International Code of Phylogenetic Nomenclature (PhyloCode)`,
  description: DESCRIPTION,
  author: AUTHORS.map((name) => ({ "@type": "Person", name })),
  url: absolute("/guide"),
  sameAs: "https://doi.org/10.11646/bpn.1.2.1",
  publisher: { "@id": ORGANIZATION_ID },
  inLanguage: "en",
};

const styles = {
  page: css({ paddingBlock: "12" }),
  title: css({ maxWidth: "measure", textStyle: "title", color: "heading" }),
  byline: css({ marginTop: "3", color: "text.muted", fontFamily: "serif", fontSize: "lg" }),
  body: css({
    marginTop: "8",
    "& h2": { scrollMarginTop: "4" },
    "& blockquote p + p": { marginTop: "2" },
  }),
  source: css({ color: "text.muted", fontSize: "sm" }),
  // Set off like a quotation, but in roman type: only the taxon names are italic.
  protologue: css({
    color: "text",
    fontStyle: "normal",
    "& > p": { marginBlock: "0" },
    "& > p + p": { marginTop: "3" },
  }),
};

const code = (path: string) => hrefFrom("phyloregnum", "phylonames", path);

/** A registered name in the sample protologues, linked to its record. */
async function Name({ number, children }: { number: number; children: string }) {
  const record = await findRecord(number);
  return <em>{record ? <Link href={recordPath(record)}>{children}</Link> : children}</em>;
}

export default function GuidePage() {
  return (
    <article className={cx(container(), styles.page)}>
      <JsonLd data={STRUCTURED_DATA} />
      <header>
        <h1 className={styles.title}>
          {TITLE} under the <cite>International Code of Phylogenetic Nomenclature (PhyloCode)</cite>
        </h1>
        <p className={styles.byline}>Philip D. Cantino, Kevin de Queiroz, and Nico Cellinese</p>
      </header>

      <div className={cx(prose(), styles.body)}>
        <p>
          We have noticed that some recent publications attempting to establish names under the{" "}
          <cite>PhyloCode</cite> have not included all the required elements. Because the
          requirements for establishing clade names under the <cite>PhyloCode</cite> differ from
          those for establishing taxon names under the rank-based codes, and because some authors
          may not be familiar with the rules of the <cite>PhyloCode</cite>, we thought it would be
          useful to outline those requirements in the form of a checklist.
        </p>
        <p>
          Articles and Recommendations cited below refer to <cite>PhyloCode</cite> version 6 (2020).
          When consulting them, the associated Notes and Examples should also be read. The{" "}
          <cite>PhyloCode</cite> is easily consulted at{" "}
          <a href={code("/code")}>phylonames.org/code</a>.
        </p>
        <p>
          Only the rules pertinent to establishment of clade names are covered in this checklist.
          Not included are the rules pertaining to (for example) determining precedence among names
          after they are established (Arts. <C to="article-12">12</C>–<C to="article-15">15</C>),
          the use of species names (which are not governed by the <cite>PhyloCode</cite>) in
          conjunction with clade names (<C to="article-21">Art. 21</C>), and governance of the{" "}
          <cite>PhyloCode</cite> (<C to="article-22">Art. 22</C>).
        </p>

        <h2 id="publication">Publication requirements</h2>
        <p>
          The following requirements apply to the publication in which the name is to be
          established:
        </p>
        <ul>
          <li>
            It must be peer-reviewed (<C to="article-4.2">Art. 4.2</C>).
          </li>
          <li>
            It may be in printed and/or electronic form but must satisfy the conditions detailed in{" "}
            <C to="article-4.2">Art. 4.2</C>. There are additional recommendations regarding
            electronic publication (Rec. <C to="recommendation-4.4a">4.4A</C>,{" "}
            <C to="recommendation-4.4b">4.4B</C>).
          </li>
          <li>
            Printed works and other materials that do <em>not</em> count as publications under the{" "}
            <cite>PhyloCode</cite> are listed in <C to="article-4.6">Art. 4.6</C>.
          </li>
        </ul>

        <h2 id="protologue">Requirements and recommendations pertaining to the protologue</h2>
        <p>
          The protologue comprises everything associated with a name when it is first established in
          a publication—e.g., description, illustrations, geographic distribution. The use of tables
          as a protologue format, especially when multiple clade names are defined, is strongly
          discouraged. Under the <cite>PhyloCode</cite>, the following information must be included
          in the protologue:
        </p>
        <ul>
          <li>
            The clade name that is being established, with the names of the nominal author(s) and—if
            it is a preexisting name that is being converted to a phylogenetically defined name—the
            date of the original publication (<C to="article-9.15">Art. 9.15</C>).
          </li>
          <li>
            Designation of the clade name as new or converted (<C to="article-9.2">Art. 9.2</C>).
          </li>
          <li>
            Registration number (<C to="article-7.2">Art. 7.2e</C>).
          </li>
          <li>
            Phylogenetic definition (Arts. <C to="article-9.3">9.3</C>, <C to="article-9.4">9.4</C>
            ).
          </li>
          <li>
            Citation of a reference phylogeny or statement about the distribution of supporting
            apomorphies (<C to="article-9.13">Art. 9.13</C>); if more than one reference phylogeny
            is cited, one of them should be designated as the primary reference phylogeny (
            <C to="recommendation-9.13b">Rec. 9.13B</C>).
          </li>
          <li>
            If the specifiers in the definition are not shown on the reference phylogeny, then it
            must be stated how the specifiers are related to the taxa that are included in the
            reference phylogeny (<C to="article-11.11">Art. 11.11</C>).
          </li>
          <li>
            Hypothesized composition of the clade (<C to="article-9.14">Art. 9.14</C>).
          </li>
          <li>
            For converted names, bibliographic citations (including all the information detailed in{" "}
            <C to="article-9.16">Art. 9.16</C>) demonstrating prior application of the name to a
            taxon approximating the clade for which it is being established (
            <C to="article-9.15">Art. 9.15</C>).
          </li>
          <li>
            In cases where more than one preexisting name has been applied to a group approximating
            the clade to be named, the rationale for choice of a name must be provided (Recs.{" "}
            <C to="recommendation-10.1a">10.1A</C>, <C to="recommendation-10.1b">10.1B</C>).
          </li>
          <li>
            It is recommended (<C to="recommendation-9c">Rec. 9C</C>) that the protologue include a
            description, diagnosis, or list of apomorphies.
          </li>
        </ul>

        <h2 id="name">Requirements pertaining to the defined name</h2>
        <ul>
          <li>
            The name must be a single word, begin with a capital letter, be composed of more than
            one letter, and consist exclusively of letters of the Latin alphabet as used in
            contemporary English (<C to="article-17.1">Art. 17.1</C>).
          </li>
          <li>
            Other letters, ligatures, numerals, apostrophes, or diacritical signs are not allowed,
            except that a hyphen is to be included in the following cases (
            <C to="article-17.1">Art. 17.1</C>):
            <ul>
              <li>
                The name is a panclade name (<C to="article-10.3">Art. 10.3</C>).
              </li>
              <li>
                The name has an apomorphy-based definition and is formed in accordance with{" "}
                <C to="article-10.8">Article 10.8</C> (involving use of the prefix <em>Apo-</em>).
              </li>
              <li>
                The name is based on the preexisting name of a subdivision of a genus (see{" "}
                <C to="recommendation-10f">Rec. 10F</C>).
              </li>
              <li>
                The name is based on a preexisting name preceded by a taxon-related prefix such as{" "}
                <em>Phyto-</em>, <em>Phyco-</em>, <em>Myco-</em>, <em>Prokaryo-</em>, or{" "}
                <em>Zoo-</em> in the situation covered by{" "}
                <C to="recommendation-10d">Recommendation 10D</C>.
              </li>
            </ul>
          </li>
          <li>
            It must be registered in RegNum (<C to="article-8.1">Art. 8.1</C>). See the{" "}
            <a href="#registration">registration instructions</a> below.
          </li>
          <li>
            It must apply to a clade that either appears on the reference phylogeny or is delimited
            by the cited apomorphies (<C to="article-9.13">Art. 9.13</C>).
          </li>
          <li>
            If a preexisting name has been applied to a taxon approximating the clade to be named or
            to a paraphyletic group originating in the same ancestor, that name must be chosen (
            <C to="article-10.1">Art. 10.1</C>) except under conditions described in{" "}
            <C to="article-10.2">Article 10.2</C>; a new name may be used if the clade has no
            preexisting name or all preexisting names (or their homonyms) have already been
            established for other clades (for these and other conditions see{" "}
            <C to="article-10.2">Art. 10.2</C>). See also Recs.{" "}
            <C to="recommendation-10.1a">10.1A</C>, <C to="recommendation-10.1b">10.1B</C>,{" "}
            <C to="recommendation-10a">10A</C>, <C to="recommendation-10b">10B</C>,{" "}
            <C to="recommendation-10c">10C</C>, <C to="recommendation-10d">10D</C>,{" "}
            <C to="recommendation-10e">10E</C>, and <C to="recommendation-10f">10F</C>.
          </li>
          <li>
            A clade name may not be converted from a preexisting specific or infraspecific epithet
            or name in the species group (<C to="article-10.10">Art. 10.10</C>).
          </li>
          <li>
            The names of total clades can either be preexisting names (applied to groups
            approximating the clade to be named) or new names formed by adding the prefix{" "}
            <em>Pan-</em> (including the hyphen) to the previously- or simultaneously-established
            name of the corresponding crown clade (for details see Arts.{" "}
            <C to="article-10.3">10.3</C>, <C to="article-10.4">10.4</C>,{" "}
            <C to="article-10.6">10.6</C>, <C to="article-10.7">10.7</C> and{" "}
            <C to="recommendation-10.4a">Rec. 10.4A</C>).
          </li>
          <li>
            In addition, there are rules and recommendations that apply only to names of crown
            clades that, under rank-based nomenclature, correspond to a monogeneric “higher” taxon (
            <C to="recommendation-10g">Rec. 10G</C>) and certain apomorphy-based clades (Arts.{" "}
            <C to="article-10.8">10.8</C>, <C to="article-10.9">10.9</C>).
          </li>
        </ul>

        <h2 id="definition">
          Requirements and recommendations pertaining to the phylogenetic definition
        </h2>
        <ul>
          <li>
            It must be written in English or Latin (<C to="article-9.3">Art. 9.3</C>).
          </li>
          <li>
            It is recommended (<C to="recommendation-9.4a">Rec. 9.4A</C>) that the wordings provided
            in Arts. <C to="article-9.5">9.5</C>–<C to="article-9.7">9.7</C> and{" "}
            <C to="article-9.9">9.9</C>–<C to="article-9.10">9.10</C> be used; if an alternative
            wording is used, a standard abbreviated definition (as provided in Arts.{" "}
            <C to="article-9.5">9.5</C>–<C to="article-9.7">9.7</C> and <C to="article-9.9">9.9</C>–
            <C to="article-9.10">9.10</C>; see also <C to="note-9.4.1">Note 9.4.1</C>) should be
            included. Examples of recommended wordings:
            <ul>
              <li>minimum-clade definition—“the smallest clade containing A and B”;</li>
              <li>maximum-clade definition—“the largest clade containing A but not Z”;</li>
              <li>
                apomorphy-based definition—“the clade for which M, as inherited by A, is an
                apomorphy”.
              </li>
            </ul>
          </li>
          <li>
            If an apomorphy-based definition is used, and if the apomorphy is a complex character
            that could have evolved in a stepwise fashion, then the author should identify which
            aspect(s) of that apomorphy must be present for an organism to be considered to belong
            to the clade thus defined (<C to="recommendation-9.7b">Rec. 9.7B</C>).
          </li>
          <li>
            If a panclade name is used, its definition must follow{" "}
            <C to="article-10.5">Article 10.5</C>: for example, “the total clade of the crown clade
            [name of the crown clade]” (see <C to="article-10.5">Art. 10.5</C> for alternative
            wordings).
          </li>
          <li>
            Specifiers must be species, specimens, or apomorphies, <em>not</em> subordinate clades (
            <C to="article-11.1">Art. 11.1</C>).
          </li>
          <li>
            When a species is used as a specifier, the author and publication year of the species
            name must be cited (<C to="article-11.3">Art. 11.3</C>).
          </li>
          <li>
            When a type specimen is used as a specifier, the species name it typifies and the author
            and publication year of that species name must be cited (
            <C to="article-11.5">Art. 11.5</C>).
          </li>
          <li>
            Specimens that are not types may be used as specifiers only in the situations listed in{" "}
            <C to="article-11.7">Article 11.7</C>, and additional information must be provided
            (Arts. <C to="article-11.8">11.8</C>, <C to="article-11.9">11.9</C>).
          </li>
          <li>
            When a clade name is converted from a preexisting name that is typified under a
            rank-based code or is derived from the stem of a typified name, then the type species or
            type specimen of that typified name must be an internal specifier (
            <C to="article-11.10">Art. 11.10</C>).
          </li>
          <li>
            Either the specifiers must be included in the reference phylogeny or a statement must be
            included indicating how the specifiers are related to the taxa that are included in the
            reference phylogeny (<C to="article-11.11">Art. 11.11</C>).
          </li>
          <li>
            If the definition is intended to prevent the use of the defined name under certain
            hypotheses of relationships, composition, or both, see Articles{" "}
            <C to="article-11.12">11.12</C>–<C to="article-11.14">11.14</C>.
          </li>
          <li>
            Definitions of converted clade names should attempt to capture the spirit of traditional
            use to the degree that it is consistent with the contemporary concept of monophyly. To
            accomplish this goal, internal specifiers of converted clade names should be chosen from
            among taxa that have traditionally been considered part of the taxon associated with the
            name being converted, and they should not include members of subtaxa that have
            traditionally been considered not to be part of that taxon (
            <C to="recommendation-11a">Rec. 11A</C>).
          </li>
          <li>
            Ichnotaxa and ootaxa should not be used as specifiers (
            <C to="recommendation-11c">Rec. 11C</C>).
          </li>
          <li>
            In a minimum-clade definition, it is best to use a set of internal specifiers that
            includes representatives of all subclades that plausibly may be sister to the rest of
            the clade being named (<C to="recommendation-11d">Rec. 11D</C>), unless doing so would
            be contrary to <C to="recommendation-11a">Rec. 11A</C> and/or{" "}
            <C to="recommendation-11b">11B</C>.
          </li>
          <li>
            In a maximum-clade definition, it is best to use a set of external specifiers that
            includes representatives of all clades that plausibly may be sister to the clade being
            named (<C to="recommendation-11e">Rec. 11E</C>).
          </li>
          <li>
            If it is important to establish two names as applying to sister clades regardless of the
            phylogeny, guidance on constructing the definition is provided in{" "}
            <C to="recommendation-11f">Recommendation 11F</C>.
          </li>
          <li>
            When defining the names of low-level clades that coincide with or overlap the boundaries
            of species, see <C to="recommendation-11h">Recommendation 11H</C>.
          </li>
        </ul>

        <h2 id="registration">Basic guidelines to register a name in RegNum</h2>
        <ul>
          <li>
            Visit <a href="https://www.phyloregnum.org">www.phyloregnum.org</a>.
          </li>
          <li>Create an account and wait for approval.</li>
          <li>Once approved, log in and click on “Create a submission”.</li>
          <li>Enter the proposed clade name and click on “Create”.</li>
          <li>
            Fill all the fields in the three main tabs: “Clade name”, “Specifiers”, “Definition”.
          </li>
          <li>
            Upon entering all required information (except information that would be unknown prior
            to publication, such as article date and page numbers), submit the record (only
            submitted records are public and can be searched and viewed), preferably after the
            article including the protologue is officially accepted for publication.
          </li>
          <li>
            Upon publication of the article, inform the database administrator, who will approve the
            record or request additional information from the author, such as article page numbers,
            year of publication, figure number(s), or any data that might have changed during the
            revision and/or proofing process.
          </li>
        </ul>

        <h2 id="examples">
          Two sample protologues adapted from <cite>Phylonyms</cite>
        </h2>
        <p>
          The literature cited and addresses of the authors are excluded in these examples but would
          be included in the larger paper of which the protologue is a part. From de Queiroz, K., P.
          D. Cantino, and J. A. Gauthier. 2020. <cite>Phylonyms: A Companion to the PhyloCode</cite>
          . CRC Press, Boca Raton, FL.
        </p>

        <blockquote className={styles.protologue}>
          <p>
            <strong>
              <Name number={21}>Campanuloideae</Name>
            </strong>{" "}
            Burnett 1835: 942, 1094, 1110 [N. Cellinese], converted clade name
          </p>
          <p>
            <strong>Registration Number:</strong> 21
          </p>
          <p>
            <strong>Definition:</strong> The crown clade originating in the most recent common
            ancestor of <em>Campanula latifolia</em> Linnaeus 1753, <em>Wahlenbergia linifolia</em>{" "}
            A. de Candolle 1830, and <em>Platycodon grandiflorus</em> (Jacquin) A. de Candolle 1830.
          </p>
          <p>
            <strong>Reference Phylogeny:</strong> Cellinese et al. (2009: Fig. 2-3). See also Eddie
            et al. (2003: Fig. 1), Haberle et al. (2009: Fig 3).
          </p>
          <p>
            <strong>Composition:</strong> The clade <em>Campanuloideae</em> comprises mainly
            temperate taxa, with approximately 1,050 species, mostly occurring in the Old World. Two
            large taxa within the <em>Campanuloideae</em> are <em>Campanula</em> (approximately 420
            species) and <em>Wahlenbergia</em> (approximately 260 species).
          </p>
          <p>
            <strong>Diagnostic Apomorphies:</strong> Possible non-DNA synapomorphies for{" "}
            <em>Campanuloideae</em> include scalariform vessel perforations and verrucose pollen
            surface (Gustafsson and Bremer, 1995), and stylar hair invagination (Erbar and Leins,
            1989, 1995, Leins and Erbar, 1990, Judd et al., 2008), although basal taxa such as{" "}
            <em>Platycodon</em> have not been thoroughly investigated. The invagination of stylar
            hairs is a process occurring during a late stage of the secondary pollen presentation
            mechanism. In <em>Campanuloideae</em>, this syndrome involves pollen being deposited
            onto stylar hairs, which subsequently invaginate, leaving a glabrous, pitted style
            (Erbar and Leins, 1989, 1995).
          </p>
          <p>
            <strong>Comments:</strong> The monophyly of <em>Campanuloideae</em> is strongly
            supported by molecular phylogenies (Eddie et al., 2003; Cellinese et al., 2009; Haberle
            et al., 2009). These studies also revealed that the species of <em>Campanuloideae</em>{" "}
            fall into three clades: one including the campanuloids, another the wahlenbergioids, and
            a third including the platycodonoids (Eddie et al., 2003; Cellinese et al., 2009;
            Haberle et al., 2009). Because these three clades are well supported and include all of
            the <em>Campanuloideae</em>, a minimum-crown-clade definition with three specifiers
            works well. The name <em>Campanulaceae</em> was applied to this clade by Shetler and
            Morin (1986), Kolakovsky (1994), and Takhtajan (1997). However, following Wagenitz
            (1964) and Cronquist (1981), most authors have used the name <em>Campanuloideae</em> for
            this clade, applying the name <em>Campanulaceae</em> to a more inclusive clade. The
            latter application of these two names is adopted here.
          </p>
        </blockquote>

        <blockquote className={styles.protologue}>
          <p>
            <strong>
              <Name number={262}>Pan-Bovidae</Name>
            </strong>{" "}
            F. Bibi and E. S. Vrba, new clade name
          </p>
          <p>
            <strong>Registration Number:</strong> 262
          </p>
          <p>
            <strong>Definition:</strong> The total clade of the crown clade <em>Bovidae</em>.
          </p>
          <p>
            <strong>Reference Phylogeny:</strong> Figure 1 in Hassanin et al. (2012).
          </p>
          <p>
            <strong>Composition:</strong> The crown clade of <em>Bovidae</em> and all extinct
            organisms that are more closely related to <em>Bovidae</em> than to any other extant
            pecorans. For taxa contained in the crown, and for potential stem species, see{" "}
            <em>Bovidae</em> and <em>Cavicornia</em> in this volume.
          </p>
          <p>
            <strong>Diagnostic Apomorphies:</strong> Although extant species can easily be
            distinguished from other crown pecorans, no unambiguous stem bovids are known. The
            problem is that the same apomorphy—un-branched, non-deciduous cranial appendages covered
            with a permanent keratin sheath (= bovid horns <em>sensu</em> Janis and Scott,
            1987)—that diagnoses <em>Cavicornia</em> relative to all other fossil and Recent
            pecorans also diagnoses <em>Bovidae</em> relative to all other crown pecorans.
            Furthermore, ‘bovid horns’ are unlikely to diagnose <em>Pan-Bovidae</em> even though all
            currently known extinct taxa that might qualify as stem bovids possess such horns (e.g.,{" "}
            <em>Eotragus</em> spp.). These three nested taxa have different theoretical
            compositions, and their diagnoses are expected to eventually differ accordingly. As a
            practical matter, however, it is currently impossible to differentiate{" "}
            <em>Pan-Bovidae</em> from either <em>Cavicornia</em> or <em>Bovidae</em>.
          </p>
          <p>
            <strong>Comments:</strong> Although <em>Bovidae</em> is arguably the name most commonly
            associated with this clade, that is largely a consequence of having failed to
            distinguish clearly between the crown clade (<em>Bovidae</em>; this volume), its total
            clade (<em>Pan-Bovidae</em>), and the origin of its distinctive horns (
            <em>Cavicornia</em>; this volume). <em>Pan-Bovidae</em> is proposed to make a
            distinction between names applied to crown vs. total clades in keeping with the broader
            goals of the <cite>ICPN</cite> to develop a general nomenclatural system for all
            biologists.
          </p>
        </blockquote>

        <p className={styles.source}>
          A version of this guide was published as: Cantino, P. D., K. de Queiroz & N. Cellinese
          (2023). A brief guide to establishing phylogenetically defined names under the{" "}
          <cite>International Code of Phylogenetic Nomenclature (PhyloCode)</cite>.{" "}
          <cite>Bulletin of Phylogenetic Nomenclature</cite> 1(2): 31–38.{" "}
          <a href="https://doi.org/10.11646/bpn.1.2.1">doi:10.11646/bpn.1.2.1</a>
        </p>
      </div>
    </article>
  );
}
