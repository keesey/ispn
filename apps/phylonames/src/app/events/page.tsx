import { css, cx } from "@ispn/ui/css";
import { button, container, prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { CitationEntry } from "@/components/CitationEntry";
import { JsonLd } from "@/components/JsonLd";
import type { Citation } from "@/lib/literature";
import { readSocietyPage } from "@/lib/society";
import { absolute, ORGANIZATION_ID } from "@/lib/structuredData";
import type { Event } from "schema-dts";
import { pageMetadata } from "@/lib/pageMetadata";

interface SocietyEvent {
  /** Anchor on this page, e.g. "ipnm1" for /events#ipnm1. */
  id: string;
  title: string;
  /** ISO dates. */
  start: string;
  end?: string;
  location: string;
  /** The programme, e.g. a PDF under /pdf/. */
  program?: string;
  /** The announcement of the event, e.g. a PDF under /documents/. */
  announcement?: string;
  /** A published report on the event, in the same form as the literature list. */
  report?: Citation;
}

interface EventsData {
  events: SocietyEvent[];
}

export function generateMetadata(): Metadata {
  const { data } = readSocietyPage<EventsData>("events");
  return pageMetadata({ title: data.title, description: data.description, path: "/events" });
}

function parts(date: string) {
  const d = new Date(`${String(date)}T00:00:00Z`);
  return {
    day: d.getUTCDate(),
    month: d.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" }),
    year: d.getUTCFullYear(),
  };
}

/** "21–23 July 2008", "28 June – 2 July 2006", "6 July 2004". */
function dateRange(start: string, end?: string): string {
  const a = parts(start);
  if (!end) return `${a.day} ${a.month} ${a.year}`;
  const b = parts(end);
  if (a.year !== b.year) return `${a.day} ${a.month} ${a.year} – ${b.day} ${b.month} ${b.year}`;
  if (a.month !== b.month) return `${a.day} ${a.month} – ${b.day} ${b.month} ${b.year}`;
  return `${a.day}–${b.day} ${b.month} ${b.year}`;
}

const styles = {
  page: css({ paddingBlock: "12" }),
  header: css({ marginBottom: "8" }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  events: css({ maxWidth: "48rem", margin: "0", padding: "0", listStyle: "none" }),
  event: css({
    marginTop: "6",
    padding: "6",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    borderTop: "4px solid {colors.brand}",
    scrollMarginTop: "6",
    _target: { boxShadow: "0 0 0 2px {colors.logo.aqua}" },
    "& > * + *": { marginTop: "3" },
    "& > h2": { color: "heading", fontFamily: "serif", fontSize: "2xl", fontWeight: "600" },
  }),
  links: css({ display: "flex", flexWrap: "wrap", gap: "3" }),
  when: css({ color: "brand", fontWeight: "600" }),
  where: css({ color: "text.muted" }),
  report: css({
    paddingTop: "4",
    borderTop: "1px solid {colors.border}",
    fontFamily: "serif",
    fontSize: "md",
    "& > strong": {
      display: "block",
      marginBottom: "1",
      color: "text.muted",
      fontFamily: "sans",
      fontSize: "sm",
    },
  }),
};

export default function EventsPage() {
  const { data, html } = readSocietyPage<EventsData>("events");
  // Newest first.
  const events = [...data.events].sort((a, b) => String(b.start).localeCompare(String(a.start)));

  const structuredData = events.map((event): Event => {
    // "Dalhousie University, Halifax, Nova Scotia, Canada": the venue, then where it is.
    const [venue, ...place] = event.location.split(", ");
    return {
      "@type": "Event",
      name: event.title,
      startDate: String(event.start),
      ...(event.end ? { endDate: String(event.end) } : {}),
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      eventStatus: "https://schema.org/EventScheduled",
      location: {
        "@type": "Place",
        name: venue,
        ...(place.length ? { address: place.join(", ") } : {}),
      },
      organizer: { "@id": ORGANIZATION_ID },
      url: absolute(`/events#${event.id}`),
    };
  });

  return (
    <div className={cx(container(), styles.page)}>
      <JsonLd data={structuredData} />
      <header className={styles.header}>
        <p className={styles.eyebrow}>Events</p>
        <h1 className={styles.title}>Meetings of the ISPN</h1>
      </header>

      {html.trim() && <div className={prose()} dangerouslySetInnerHTML={{ __html: html }} />}

      {/* Each event keeps its id from the old site, e.g. /events#ipnm1. */}
      <ol className={styles.events}>
        {events.map((event) => (
          <li key={event.id} id={event.id} className={styles.event}>
            <h2>{event.title}</h2>
            <p>
              <time className={styles.when} dateTime={String(event.start)}>
                {dateRange(String(event.start), event.end && String(event.end))}
              </time>
              <br />
              <span className={styles.where}>{event.location}</span>
            </p>
            {(event.program || event.announcement) && (
              <p className={styles.links}>
                {event.program && (
                  <a className={button({ variant: "secondary" })} href={event.program}>
                    Program (PDF)
                  </a>
                )}
                {event.announcement && (
                  <a className={button({ variant: "secondary" })} href={event.announcement}>
                    Announcement (PDF)
                  </a>
                )}
              </p>
            )}
            {event.report && (
              <p className={styles.report}>
                <strong>Meeting report</strong>
                <CitationEntry citation={event.report} />
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
