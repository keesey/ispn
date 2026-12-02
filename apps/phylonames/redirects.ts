import type { NextConfig } from "next";

type Redirect = Awaited<ReturnType<NonNullable<NextConfig["redirects"]>>>[number];

/**
 * Old URLs of the PhyloCode, as [source, destination]. The Code is cited by its URLs, so every
 * address the old site served still works.
 *
 * Browsers do not send the fragment of a URL to the server, and keep the requested one only when
 * the destination has none. So /code/chapters/2/#article-4.1 still lands on Article 4.1, but
 * /code/articles/2/#note-2.1.1 lands on #article-2, as it did on the old site.
 */
const legacy: [source: string, destination: string][] = [
  // Pages of the Code that only redirected: the chapters and divisions to their first page, and
  // Articles 1 to 3 to their sections of the Chapter I page.
  ["/code/appendices", "/code/appendices/a/"],
  ["/code/articles/1", "/code/chapters/1/#article-1"],
  ["/code/articles/2", "/code/chapters/1/#article-2"],
  ["/code/articles/3", "/code/chapters/1/#article-3"],
  ["/code/chapters/2", "/code/articles/4/"],
  ["/code/chapters/3", "/code/articles/6/"],
  ["/code/chapters/4", "/code/articles/9/"],
  ["/code/chapters/5", "/code/articles/12/"],
  ["/code/chapters/6", "/code/articles/16/"],
  ["/code/chapters/7", "/code/articles/17/"],
  ["/code/chapters/8", "/code/articles/19/"],
  ["/code/chapters/9", "/code/articles/20/"],
  ["/code/chapters/10", "/code/articles/21/"],
  ["/code/chapters/11", "/code/articles/22/"],
  ["/code/divisions/2", "/code/chapters/1/"],
  // The site before the Code moved under /code/.
  ["/appendixa.html", "/code/appendices/a/"],
  ["/appendixb.html", "/code/appendices/b/"],
  ["/appendixc.html", "/code/appendices/c/"],
  ["/art1-3.html", "/code/chapters/1/"],
  ["/art4-5.html", "/code/articles/4/"],
  ["/art6.html", "/code/articles/6/"],
  ["/art7.html", "/code/articles/7/"],
  ["/art8.html", "/code/articles/8/"],
  ["/art9.html", "/code/preface/literature-cited/"],
  ["/art10.html", "/code/articles/10/"],
  ["/art11.html", "/code/articles/11/"],
  ["/art12.html", "/code/articles/12/"],
  ["/art13.html", "/code/articles/13/"],
  ["/art14.html", "/code/articles/14/"],
  ["/art15.html", "/code/articles/15/"],
  ["/art16.html", "/code/articles/16/"],
  ["/art17.html", "/code/articles/17/"],
  ["/art18.html", "/code/articles/18/"],
  ["/art19.html", "/code/articles/19/"],
  ["/art20.html", "/code/articles/20/"],
  ["/art21.html", "/code/articles/21/"],
  ["/art22.html", "/code/articles/22/"],
  ["/citations.html", "/code/articles/11/"],
  ["/documents.html", "/documents/"],
  ["/events.html", "/events/"],
  ["/glossary.html", "/code/glossary/"],
  ["/indx.html", "/code/index/"],
  ["/preamble.html", "/code/preamble/"],
  ["/preface.html", "/code/preface/"],
  ["/principles.html", "/code/divisions/1/"],
  ["/table1.html", "/code/appendices/c/"],
  ["/toc.html", "/code/#toc"],
];

export const redirects: Redirect[] = legacy.map(([source, destination]) => ({
  source,
  destination,
  permanent: true,
}));
