import { redirectToRecord } from "@/lib/redirectToRecord";

/** The old site's record address (/search/4, opened in a modal) → /names/4/Acrodonta. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return redirectToRecord(request, (await params).id);
}
