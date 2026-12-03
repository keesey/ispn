import { redirectToRecord } from "@/lib/redirectToRecord";

/** The old site's other record address (/name/4) → /names/4/Acrodonta. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return redirectToRecord(request, (await params).id);
}
