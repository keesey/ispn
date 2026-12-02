import { css, cx } from "@ispn/ui/css";
import { container, prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { Email } from "@/components/Email";
import { PayPalButton } from "@/components/PayPalButton";
import { getGovernance } from "@/lib/governance";
import { inlineMarkdown, readSocietyPage } from "@/lib/society";
import { pageMetadata } from "@/lib/pageMetadata";

interface MembershipType {
  /** Anchor on this page, e.g. "student" for /membership#student. */
  id: string;
  name: string;
  /** In US dollars. Left out for a donation, where the payer chooses. */
  amount?: number;
  /** Inline Markdown. */
  description?: string;
  /** Inline Markdown, shown smaller under the description. */
  note?: string;
  /** What the payment is for, as PayPal shows it. */
  itemName: string;
}

interface MembershipData {
  types: MembershipType[];
  paymentNote?: string;
  treasurerAddress: string[];
}

export function generateMetadata(): Metadata {
  const { data } = readSocietyPage<MembershipData>("membership");
  return pageMetadata({ title: data.title, description: data.description, path: "/membership" });
}

const styles = {
  page: css({ paddingBlock: "12" }),
  header: css({ marginBottom: "8" }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  section: css({
    marginTop: "16",
    scrollMarginTop: "6",
    "& > h2": {
      marginBottom: "6",
      color: "heading",
      fontFamily: "serif",
      fontSize: "3xl",
      fontWeight: "600",
    },
  }),
  types: css({
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(16rem, 1fr))",
    gap: "4",
    margin: "0",
    padding: "0",
    listStyle: "none",
  }),
  type: css({
    display: "flex",
    flexDirection: "column",
    gap: "2",
    padding: "5",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    background: "surface",
    scrollMarginTop: "6",
    _target: { borderColor: "brand", boxShadow: "0 0 0 2px {colors.logo.aqua}" },
    "& > h3": { color: "heading", fontFamily: "serif", fontSize: "xl", fontWeight: "600" },
    "& > p": { margin: "0" },
    "& > form": { marginTop: "auto", paddingTop: "2" },
  }),
  amount: css({ color: "brand", fontSize: "2xl", fontWeight: "700", lineHeight: "1.2" }),
  note: css({ color: "text.muted", fontSize: "sm", fontStyle: "italic" }),
  paymentNote: css({ marginTop: "4", color: "text.muted", fontSize: "sm" }),
  address: css({ fontStyle: "normal", lineHeight: "1.7" }),
};

function TypeCard({ type }: { type: MembershipType }) {
  return (
    <li id={type.id} className={styles.type}>
      <h3>{type.name}</h3>
      {type.amount !== undefined && (
        <p className={styles.amount}>${type.amount.toLocaleString("en-US")}</p>
      )}
      {type.description && (
        <p dangerouslySetInnerHTML={{ __html: inlineMarkdown(type.description) }} />
      )}
      {type.note && (
        <p
          className={styles.note}
          dangerouslySetInnerHTML={{ __html: inlineMarkdown(type.note) }}
        />
      )}
      {type.amount !== undefined ? (
        <PayPalButton itemName={type.itemName} amount={String(type.amount)} bn="PP-BuyNowBF">
          Pay now
        </PayPalButton>
      ) : (
        <PayPalButton itemName={type.itemName} bn="PP-DonationsBF">
          Donate
        </PayPalButton>
      )}
    </li>
  );
}

export default function MembershipPage() {
  const { data, html } = readSocietyPage<MembershipData>("membership");
  // The Treasurer's name and email come from the council list, so they change in one place.
  const treasurer = getGovernance().officers.find((officer) => officer.title === "Treasurer");
  const [user, domain] = treasurer?.email?.split("@") ?? [];

  return (
    <div className={cx(container(), styles.page)}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Join</p>
        <h1 className={styles.title}>{data.title}</h1>
      </header>

      <div className={prose()} dangerouslySetInnerHTML={{ __html: html }} />

      {/* The ids membershiptypes, contact and each type's id are linked from the text. */}
      <section id="membershiptypes" className={styles.section}>
        <h2>Membership Types</h2>
        <ul className={styles.types}>
          {data.types.map((type) => (
            <TypeCard key={type.id} type={type} />
          ))}
        </ul>
        {data.paymentNote && <p className={styles.paymentNote}>{data.paymentNote}</p>}
      </section>

      <section id="contact" className={styles.section}>
        <h2>Contact the Treasurer</h2>
        <address className={styles.address}>
          {treasurer && <strong>{treasurer.name}</strong>}
          {data.treasurerAddress.map((line) => (
            <span key={line}>
              <br />
              {line}
            </span>
          ))}
          {user && domain && (
            <>
              <br />
              <Email user={user} domain={domain} />
            </>
          )}
        </address>
      </section>
    </div>
  );
}
