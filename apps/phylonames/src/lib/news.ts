import { listSocietyPages, readSocietyPage } from "./society";

/**
 * News items are files in content/society/news/, named by id (the date, with a suffix when two
 * share one: 2020-06-08-a). An item with a body has its own page at /news/<id>; otherwise it
 * may link elsewhere.
 */
export interface NewsItem {
  id: string;
  /** Inline Markdown. */
  title: string;
  /** ISO date, e.g. "2024-10-02". */
  date: string;
  /** Inline Markdown. */
  summary?: string;
  /** Where the item leads, when it has no page of its own. */
  link?: { href: string; label: string };
  /** Shown on the home page. */
  featured?: boolean;
  /** The article, as HTML, if the item has a page of its own. */
  html?: string;
}

type NewsData = Omit<NewsItem, "id" | "html">;

export function readNewsItem(id: string): NewsItem {
  const { data, html } = readSocietyPage<NewsData>(`news/${id}`);
  return { ...data, date: String(data.date), id, html: html.trim() ? html : undefined };
}

/** Every item, newest first. */
export function listNews(): NewsItem[] {
  return listSocietyPages("news")
    .map((name) => readNewsItem(name.slice("news/".length)))
    .sort((a, b) => b.id.localeCompare(a.id));
}

/** "2 October 2024" */
export function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Where an item leads: its own page, or its link. */
export function newsHref(item: NewsItem): string | undefined {
  return item.html ? `/news/${item.id}` : item.link?.href;
}
