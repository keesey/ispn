import { NextResponse } from "next/server";
import { findRecord, recordPath } from "./records";

/**
 * A permanent redirect to the record with this registration number, or 404. For short links
 * (/names/4) and the old site's addresses (/search/4, /name/4).
 */
export function redirectToRecord(request: Request, number: string): Response {
  const record = /^\d+$/.test(number) ? findRecord(Number(number)) : undefined;
  if (!record) return new Response("Not found", { status: 404 });
  return NextResponse.redirect(new URL(recordPath(record), request.url), 308);
}
