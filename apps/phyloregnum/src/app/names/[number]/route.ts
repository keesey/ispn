import { redirectToRecord } from "@/lib/redirectToRecord";

/** /names/4 → /names/4/Acrodonta: the short, permanent link to a record. */
export async function GET(request: Request, { params }: { params: Promise<{ number: string }> }) {
  return redirectToRecord(request, (await params).number);
}
