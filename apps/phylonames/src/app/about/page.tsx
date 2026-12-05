import { css, cx } from "@ispn/ui/css";
import { container, prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { PayPalButton } from "@/components/PayPalButton";
import { PeopleList } from "@/components/PeopleList";
import { getGovernance } from "@/lib/governance";
import { readSocietyPage } from "@/lib/society";
import { absolute, ORGANIZATION_ID } from "@/lib/structuredData";
import type { AboutPage } from "schema-dts";
import { pageMetadata } from "@/lib/pageMetadata";

interface AboutData {
  donation?: { label: string; button: string; itemName: string };
}

export function generateMetadata(): Metadata {
  const { data } = readSocietyPage<AboutData>("about");
  return pageMetadata({ title: data.title, description: data.description, path: "/about" });
}

const styles = {
  page: css({ paddingBlock: "12" }),
  header: css({ marginBottom: "8" }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  donation: css({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "4",
    maxWidth: "measure",
    marginTop: "8",
    padding: "5",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    background: "surface.raised",
    "& > p": { flex: "1", minWidth: "12rem", margin: "0", fontWeight: "600" },
  }),
  section: css({
    maxWidth: "48rem",
    marginTop: "16",
    scrollMarginTop: "6",
    "& h2": { color: "heading", fontFamily: "serif", fontSize: "3xl", fontWeight: "600" },
    "& h3": {
      marginTop: "8",
      marginBottom: "2",
      color: "heading",
      fontFamily: "serif",
      fontSize: "xl",
      fontWeight: "600",
    },
    "& section": { scrollMarginTop: "6" },
  }),
};

export default function AboutPage() {
  const { data, html } = readSocietyPage<AboutData>("about");
  const { officers, atLarge, committees } = getGovernance();

  return (
    <div className={cx(container(), styles.page)}>
      <JsonLd
        data={
          {
            "@type": "AboutPage",
            name: data.title,
            url: absolute("/about"),
            mainEntity: { "@id": ORGANIZATION_ID },
          } satisfies AboutPage
        }
      />
      <header className={styles.header}>
        <p className={styles.eyebrow}>About</p>
        <h1 className={styles.title}>{data.title}</h1>
      </header>

      <div className={prose()} dangerouslySetInnerHTML={{ __html: html }} />

      {data.donation && (
        <div className={styles.donation}>
          <p>{data.donation.label}</p>
          <PayPalButton itemName={data.donation.itemName} bn="PP-DonationsBF">
            {data.donation.button}
          </PayPalButton>
        </div>
      )}

      {/* The ids council, committees, cpn and reg are linked from the text and from elsewhere. */}
      <section id="council" className={styles.section}>
        <h2>Council</h2>
        <h3>Officers</h3>
        <PeopleList
          groups={officers.map(({ title, ...person }) => ({ label: title, people: [person] }))}
        />
        <h3>Members at Large</h3>
        <PeopleList groups={[{ label: "Members", people: atLarge }]} />
      </section>

      <section id="committees" className={styles.section}>
        <h2>Committees</h2>
        {committees.map((committee) => (
          <section key={committee.id} id={committee.id}>
            <h3>{committee.name}</h3>
            <PeopleList
              groups={committee.groups.map(({ name, members }) => ({
                label: name,
                people: members,
              }))}
            />
          </section>
        ))}
      </section>
    </div>
  );
}
