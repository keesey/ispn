import type { Thing } from "@/lib/structuredData";

/**
 * schema.org structured data for search engines, as a JSON-LD script. Several nodes go in one
 * @graph. "<" is escaped so text in the data cannot close the script element.
 */
export function JsonLd({ data }: { data: Thing | Thing[] }) {
  const json = JSON.stringify({
    "@context": "https://schema.org",
    ...(Array.isArray(data) ? { "@graph": data } : data),
  }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
