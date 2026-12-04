import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { inlineMarkdown, readSocietyPage } from "@/lib/society";
import { pageMetadata } from "@/lib/pageMetadata";

interface SocietyDocument {
  title: string;
  /** ISO date, to the day or the month: "2010-01-12", "2014-01". */
  date?: string;
  /** Paths of the files, e.g. "/documents/PhyloCode5.pdf" (in apps/phylonames/public/). */
  files: string[];
  /** Inline Markdown. */
  note?: string;
}

interface DocumentSection {
  /** Anchor on this page, e.g. "drafts" for /documents#drafts. */
  id: string;
  /** Inline Markdown. */
  title: string;
  /** Inline Markdown, shown under the title. */
  text?: string;
  documents?: SocietyDocument[];
}

interface DocumentsData {
  sections: DocumentSection[];
}

export function generateMetadata(): Metadata {
  const { data } = readSocietyPage<DocumentsData>("documents");
  return pageMetadata({ title: data.title, description: data.description, path: "/documents" });
}

const FORMATS: Record<string, string> = {
  pdf: "PDF",
  doc: "Word",
  docx: "Word",
};

/** "PDF · 588 KB", from the file's extension and size. */
function describe(href: string): { format: string; size?: string } {
  const extension = path.extname(href).slice(1).toLowerCase();
  const format = FORMATS[extension] ?? extension.toUpperCase();
  const file = path.join(process.cwd(), "public", href);
  if (!existsSync(file)) return { format };
  const bytes = statSync(file).size;
  const size =
    bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return { format, size };
}

/** "12 January 2010", or "January 2014" when only the month is given. */
function formatDate(date: string): string {
  const [year, month, day] = String(date).split("-").map(Number);
  const d = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1));
  return d.toLocaleDateString("en-GB", {
    ...(day ? { day: "numeric" } : {}),
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const styles = {
  page: css({ paddingBlock: "12" }),
  header: css({ marginBottom: "4" }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  section: css({
    maxWidth: "48rem",
    marginTop: "12",
    scrollMarginTop: "6",
    "& > h2": { color: "heading", fontFamily: "serif", fontSize: "2xl", fontWeight: "600" },
    "& > p": { marginTop: "2", color: "text.muted" },
  }),
  list: css({
    marginTop: "4",
    padding: "0",
    listStyle: "none",
    borderTop: "1px solid {colors.border}",
  }),
  item: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", sm: "1fr auto" },
    alignItems: "baseline",
    gap: "3",
    paddingBlock: "4",
    borderBottom: "1px solid {colors.border}",
  }),
  docTitle: css({ fontWeight: "600", color: "heading" }),
  date: css({ display: "block", color: "text.muted", fontSize: "sm" }),
  note: css({ marginTop: "1", color: "text.muted", fontSize: "sm" }),
  files: css({
    display: "flex",
    flexWrap: "wrap",
    gap: "2",
    margin: "0",
    padding: "0",
    listStyle: "none",
    sm: { justifyContent: "flex-end" },
  }),
  file: css({
    display: "inline-flex",
    alignItems: "baseline",
    gap: "1.5",
    paddingInline: "3",
    paddingBlock: "1.5",
    border: "1px solid {colors.border}",
    borderRadius: "control",
    fontSize: "sm",
    fontWeight: "600",
    textDecoration: "none",
    whiteSpace: "nowrap",
    _hover: { borderColor: "brand", background: "surface.raised" },
  }),
  size: css({ color: "text.muted", fontWeight: "400" }),
};

export default function DocumentsPage() {
  const { data } = readSocietyPage<DocumentsData>("documents");

  return (
    <div className={cx(container(), styles.page)}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Documents</p>
        <h1 className={styles.title}>{data.title}</h1>
      </header>

      {/* Each section keeps its id from the old site, e.g. /documents#drafts. */}
      {data.sections.map((section) => (
        <section key={section.id} id={section.id} className={styles.section}>
          <h2 dangerouslySetInnerHTML={{ __html: inlineMarkdown(section.title) }} />
          {section.text && <p dangerouslySetInnerHTML={{ __html: inlineMarkdown(section.text) }} />}
          {section.documents && (
            <ul className={styles.list}>
              {section.documents.map((document) => (
                <li key={document.title} className={styles.item}>
                  <div>
                    <span className={styles.docTitle}>{document.title}</span>
                    {document.date && (
                      <time className={styles.date} dateTime={String(document.date)}>
                        {formatDate(String(document.date))}
                      </time>
                    )}
                    {document.note && (
                      <p
                        className={styles.note}
                        dangerouslySetInnerHTML={{ __html: inlineMarkdown(document.note) }}
                      />
                    )}
                  </div>
                  <ul className={styles.files}>
                    {document.files.map((href) => {
                      const { format, size } = describe(href);
                      return (
                        <li key={href}>
                          <a className={styles.file} href={href} download>
                            {format}
                            {size && (
                              <span className={styles.size}>
                                <span className={css({ srOnly: true })}>, </span>
                                {size}
                              </span>
                            )}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
