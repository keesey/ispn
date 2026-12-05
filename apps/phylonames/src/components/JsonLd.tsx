import type { Graph, Thing, WithContext } from "schema-dts";

/**
 * schema.org structured data for search engines, as a JSON-LD script. Several nodes go in one
 * @graph. "<" is escaped so text in the data cannot close the script element.
 */
export function JsonLd({ data }: { data: Thing | Thing[] }) {
  const document: Graph | WithContext<Thing> = Array.isArray(data)
    ? { "@context": "https://schema.org", "@graph": data }
    : Object.assign({ "@context": "https://schema.org" as const }, data);
  const json = JSON.stringify(document).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
