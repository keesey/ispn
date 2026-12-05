import { cx } from "@ispn/ui/css";
import { prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CodePageHeader } from "@/components/code/CodePageHeader";
import { CodePager } from "@/components/code/CodePager";
import { CodeShell } from "@/components/code/CodeShell";
import { codeText } from "@/components/code/codeText";
import { JsonLd } from "@/components/JsonLd";
import { codeHref, entryName, findPage, getToc, migratedPages, readPageHtml } from "@/lib/code";
import { absolute, breadcrumbs, CODE_ID } from "@/lib/structuredData";
import type { Chapter } from "schema-dts";
import { pageMetadata } from "@/lib/pageMetadata";

type Props = { params: Promise<{ slug: string[] }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return migratedPages().map(({ entry }) => ({ slug: entry.path.split("/") }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage((await params).slug.join("/"));
  if (!page) return {};
  const toc = getToc();
  const name = entryName(page.entry);
  return {
    ...pageMetadata({
      title: `${name} · ${toc.shortTitle}`,
      description: `${[...page.ancestors.map(entryName), name].join(", ")}, of the ${toc.title} (${toc.shortTitle}).`,
      path: codeHref(page.entry.path),
    }),
    authors: toc.authors.map((name) => ({ name })),
  };
}

export default async function CodePage({ params }: Props) {
  const page = findPage((await params).slug.join("/"));
  if (!page) notFound();
  const { entry, ancestors, previous, next } = page;
  const structuredData = [
    {
      "@type": "Chapter",
      name: entryName(entry),
      url: absolute(codeHref(entry.path)),
      isPartOf: { "@id": CODE_ID },
      inLanguage: "en",
    } satisfies Chapter,
    breadcrumbs([
      { name: getToc().shortTitle, path: "/code" },
      ...ancestors.map((ancestor) => ({
        name: entryName(ancestor),
        path: ancestor.redirect ? undefined : codeHref(ancestor.path),
      })),
      { name: entryName(entry) },
    ]),
  ];

  return (
    <CodeShell current={entry.path}>
      <JsonLd data={structuredData} />
      <CodePageHeader entry={entry} ancestors={ancestors} />
      <article
        className={cx(prose(), codeText)}
        dangerouslySetInnerHTML={{ __html: readPageHtml(entry.path) }}
      />
      <CodePager previous={previous} next={next} />
    </CodeShell>
  );
}
