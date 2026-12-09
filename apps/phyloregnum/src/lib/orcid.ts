/**
 * ORCID's public API, for what a person's ORCID record says about them: here, the email addresses
 * they have made public there. Sign-in (auth.ts) gets only their iD and name.
 *
 * Requests carry a /read-public token from the site's ORCID application (client credentials), when
 * sign-in is set up; the public API also answers without one, more slowly under load.
 */

const issuer = process.env.AUTH_ORCID_ISSUER ?? "https://orcid.org";
/** https://pub.orcid.org/v3.0, or https://pub.sandbox.orcid.org/v3.0 for the sandbox. */
const api = `${issuer.replace("://", "://pub.")}/v3.0`;
const TIMEOUT_MS = 5000;

let token: Promise<string | undefined> | undefined;

/** A /read-public token, asked for once per server instance; they last about twenty years. */
function readPublicToken(): Promise<string | undefined> {
  const { AUTH_ORCID_ID: id, AUTH_ORCID_SECRET: secret } = process.env;
  if (!id || !secret) return Promise.resolve(undefined);
  token ??= fetch(`${issuer}/oauth/token`, {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({
      client_id: id,
      client_secret: secret,
      grant_type: "client_credentials",
      scope: "/read-public",
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`ORCID token request: ${response.status}`);
      return ((await response.json()) as { access_token: string }).access_token;
    })
    .catch((error: unknown) => {
      console.warn("Couldn't get an ORCID /read-public token; asking without one.", error);
      token = undefined;
      return undefined;
    });
  return token;
}

interface OrcidEmails {
  email?: { email: string; verified?: boolean; visibility?: string }[];
}

/**
 * The addresses a person's ORCID record makes public and ORCID has verified, lowercased; empty if
 * ORCID can't be reached. Not cached: what the record says now is what counts.
 */
export async function verifiedPublicEmails(orcid: string): Promise<string[]> {
  try {
    const bearer = await readPublicToken();
    const response = await fetch(`${api}/${orcid}/email`, {
      headers: {
        Accept: "application/json",
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`ORCID email request: ${response.status}`);
    const { email = [] } = (await response.json()) as OrcidEmails;
    return email
      .filter((e) => e.verified === true && e.visibility === "public")
      .map((e) => e.email.trim().toLowerCase());
  } catch (error) {
    console.warn(`Couldn't read the email addresses on ORCID record ${orcid}.`, error);
    return [];
  }
}
