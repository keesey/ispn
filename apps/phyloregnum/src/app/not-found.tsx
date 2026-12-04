import { NotFound } from "@ispn/ui";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Incertae Sedis",
  robots: { index: false, follow: false },
};

/** Any page that isn't there, and anything a page reports with notFound(). */
export default function NotFoundPage() {
  return <NotFound />;
}
