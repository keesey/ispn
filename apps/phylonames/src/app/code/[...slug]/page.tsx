import { cx } from "@ispn/ui/css";
import { prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CodePageHeader } from "@/components/code/CodePageHeader";
import { CodePager } from "@/components/code/CodePager";
import { CodeShell } from "@/components/code/CodeShell";
import { codeText } from "@/components/code/codeText";
import { entryName, findPage, migratedPages, readPageHtml, getToc } from "@/lib/code";

type Props = { params: Promise<{ slug: string[] }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return migratedPages().map(({ entry }) => ({ slug: entry.path.split("/") }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage((await params).slug.join("/"));
  if (!page) return {};
  const toc = getToc();
  return {
    title: `${entryName(page.entry)} · ${toc.shortTitle}`,
    authors: toc.authors.map((name) => ({ name })),
  };
}

export default async function CodePage({ params }: Props) {
  const page = findPage((await params).slug.join("/"));
  if (!page) notFound();
  const { entry, ancestors, previous, next } = page;

  return (
    <CodeShell current={entry.path}>
      <CodePageHeader entry={entry} ancestors={ancestors} />
      <article
        className={cx(prose(), codeText)}
        dangerouslySetInnerHTML={{ __html: readPageHtml(entry.path) }}
      />
      <CodePager previous={previous} next={next} />
    </CodeShell>
  );
}
