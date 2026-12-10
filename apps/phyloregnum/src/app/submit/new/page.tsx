import type { Metadata } from "next";
import { requireSubmitter } from "@/lib/submitter";
import { emptyRegistration } from "../form/empty";
import { FormPage } from "../form/FormPage";

export const metadata: Metadata = {
  title: "Register a name",
  robots: { index: false, follow: false },
};

// Per request: otherwise a build without sign-in's credentials saves its "not found" as the page.
export const dynamic = "force-dynamic";

/** "Given Family" as a person's name parts: the last word as the surname. */
function nameParts(name: string | null | undefined) {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const family = words.pop() ?? "";
  return { family, ...(words.length ? { given: words.join(" ") } : {}) };
}

/** A new registration, its first author the person signed in. */
export default async function NewSubmissionPage() {
  const user = await requireSubmitter("/submit/new");
  const registration = emptyRegistration({ ...nameParts(user.name), orcid: user.orcid });
  return <FormPage registration={registration} />;
}
