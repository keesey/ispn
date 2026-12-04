import { db, EDITABLE_STATUSES, loadRegistration } from "@ispn/regnum-db";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireSubmitter } from "@/lib/submitter";
import { FormPage } from "../form/FormPage";
import { PublicationPage } from "../form/PublicationPage";

export const metadata: Metadata = {
  title: "Register a name",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The submitter's own draft, or a registration returned to them; or, once it is registered and
 * until it is published, its publication. Otherwise it can't be changed here, so it goes back to
 * the list; anyone else's is "not found".
 */
export default async function EditSubmissionPage({ params }: Props) {
  const { id } = await params;
  const { submitterId } = await requireSubmitter(`/submit/${id}`);
  if (!UUID.test(id)) notFound();
  const r = await loadRegistration(db(), { id });
  if (!r || r.submitterId !== submitterId || r.kind !== "name") notFound();
  if (r.status === "registered") return <PublicationPage registration={r} />;
  if (!EDITABLE_STATUSES.includes(r.status)) redirect("/submit");
  return <FormPage registration={r} />;
}
