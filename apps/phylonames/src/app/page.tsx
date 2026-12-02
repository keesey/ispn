import { PhyloCodeLogo } from "@ispn/ui";
import Link from "next/link";

export default function HomePage() {
  return (
    <>
      <section className="ispn-section">
        <div className="ispn-container ispn-grid" style={{ alignItems: "center" }}>
          <div className="ispn-stack">
            <h1 className="ispn-title">Naming clades by their phylogenetic definitions</h1>
            <p className="ispn-lede">
              The ISPN promotes phylogenetic nomenclature and supports the <cite>PhyloCode</cite>{" "}
              and RegNum, its registration database.
            </p>
            <p>
              <Link className="ispn-button" href="/code/">
                Read the PhyloCode
              </Link>{" "}
              <Link className="ispn-button ispn-button--secondary" href="/membership/">
                Become a member
              </Link>
            </p>
          </div>
          <PhyloCodeLogo style={{ width: "100%", maxWidth: "24rem", justifySelf: "center" }} />
        </div>
      </section>

      <section className="ispn-section">
        <div className="ispn-container ispn-grid">
          <article className="ispn-card">
            <h2 className="ispn-card__title">
              <Link href="/code/">The PhyloCode</Link>
            </h2>
            <p>
              The International Code of Phylogenetic Nomenclature: rules for naming clades and
              species based on phylogeny.
            </p>
          </article>
          <article className="ispn-card">
            <h2 className="ispn-card__title">
              <a href="https://phyloregnum.org/">RegNum</a>
            </h2>
            <p>The registration database for names established under the PhyloCode.</p>
          </article>
          <article className="ispn-card">
            <h2 className="ispn-card__title">
              <Link href="/news/">News</Link>
            </h2>
            <p>
              Announcements from the Society, the Committee on Phylogenetic Nomenclature and RegNum.
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
