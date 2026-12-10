import { SUPPORT_EMAIL } from "@ispn/ui";
import { headers } from "next/headers";

/**
 * Email from RegNum, through Resend (plan, section 4). Until RESEND_API_KEY and REGNUM_MAIL_FROM
 * are set, nothing is sent, and the features that need email aren't offered. Replies go to the
 * support address: the sending address receives no mail.
 */
export const mailAvailable = Boolean(process.env.RESEND_API_KEY && process.env.REGNUM_MAIL_FROM);

export async function sendMail(message: { to: string; subject: string; text: string }) {
  if (!mailAvailable) throw new Error("Email is not set up (RESEND_API_KEY, REGNUM_MAIL_FROM).");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.REGNUM_MAIL_FROM,
      reply_to: SUPPORT_EMAIL,
      ...message,
    }),
  });
  if (!response.ok) {
    throw new Error(`Resend refused the message: ${response.status} ${await response.text()}`);
  }
}

/** The site's own address, for links in email: AUTH_URL when set, else the request's. */
export async function siteOrigin(): Promise<string> {
  if (process.env.AUTH_URL) return new URL(process.env.AUTH_URL).origin;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
