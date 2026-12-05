import NextAuth, { customFetch, type DefaultSession } from "next-auth";
import type { OIDCConfig } from "next-auth/providers";

/**
 * Sign-in with ORCID, through Auth.js (plan, section 6: "Sign-in with ORCID, plus email links as
 * a fallback. No passwords are stored").
 *
 * Until the database exists, sessions are stateless: an encrypted cookie holding the person's
 * ORCID iD and name. Roles come from environment variables listing ORCID iDs. When the database
 * arrives, an Auth.js adapter stores accounts and sessions there, and the email-link fallback
 * (which needs to store one-time tokens) can be added.
 *
 * Environment (see .env.example):
 * - AUTH_SECRET: encrypts the session cookie.
 * - AUTH_ORCID_ID, AUTH_ORCID_SECRET: the ORCID application's client credentials.
 * - AUTH_ORCID_ISSUER: https://sandbox.orcid.org for testing; https://orcid.org in production.
 * - REGNUM_REVIEWERS, REGNUM_ADMINS: comma-separated ORCID iDs.
 */

export type Role = "user" | "reviewer" | "admin";

declare module "next-auth" {
  interface Session {
    user: {
      /** The person's ORCID iD, e.g. "0000-0002-1825-0097". */
      orcid: string;
      role: Role;
    } & DefaultSession["user"];
  }
}

/** The ORCID claims in the ID token (ORCID's OpenID Connect implementation). */
interface OrcidProfile {
  sub: string;
  given_name?: string;
  family_name?: string;
  name?: string;
}

const issuer = process.env.AUTH_ORCID_ISSUER ?? "https://orcid.org";

const orcid: OIDCConfig<OrcidProfile> = {
  id: "orcid",
  name: "ORCID",
  type: "oidc",
  issuer,
  clientId: process.env.AUTH_ORCID_ID,
  clientSecret: process.env.AUTH_ORCID_SECRET,
  authorization: { params: { scope: "openid" } },
  // ORCID's discovery document (/.well-known/openid-configuration) lists only client_secret_post
  // for the token endpoint, and no PKCE methods, so check state and nonce instead.
  client: { token_endpoint_auth_method: "client_secret_post" },
  checks: ["state", "nonce"],
  [customFetch]: orcidFetch,
  profile(profile) {
    const name = [profile.given_name, profile.family_name].filter(Boolean).join(" ");
    return { id: profile.sub, name: name || profile.name || profile.sub };
  },
};

/**
 * Requests to ORCID go through here, to give the token request the site's own address.
 *
 * ORCID requires the token request's redirect_uri to match the one sent when signing in, exactly.
 * Signing in takes the site's address from AUTH_URL, but the callback takes it from the request
 * URL, and the Next.js dev server reports 127.0.0.1 as localhost there (NextRequest normalizes
 * it, so neither AUTH_URL nor rebuilding the request helps). ORCID accepts 127.0.0.1 but not
 * localhost, so locally the two would differ. On a real domain they agree and nothing changes.
 */
async function orcidFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const site = process.env.AUTH_URL;
  if (site && init?.body instanceof URLSearchParams && init.body.has("redirect_uri")) {
    const redirect = new URL(init.body.get("redirect_uri")!);
    const { origin } = new URL(site);
    if (redirect.origin !== origin) {
      const body = new URLSearchParams(init.body);
      body.set("redirect_uri", `${origin}${redirect.pathname}${redirect.search}`);
      init = { ...init, body };
    }
  }
  return fetch(input, init);
}

/** Whether sign-in is configured here; until it is, sign-in stays on the old application. */
export const signInAvailable = Boolean(process.env.AUTH_ORCID_ID && process.env.AUTH_ORCID_SECRET);

function listed(variable: string | undefined, orcidId: string): boolean {
  return (variable ?? "")
    .split(",")
    .map((id) => id.trim())
    .includes(orcidId);
}

/** A person's role, until roles are stored in the database. */
export function roleOf(orcidId: string): Role {
  if (listed(process.env.REGNUM_ADMINS, orcidId)) return "admin";
  if (listed(process.env.REGNUM_REVIEWERS, orcidId)) return "reviewer";
  return "user";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [orcid],
  // A week, rather than Auth.js's 30 days: a session in a cookie can't be ended from the server,
  // except by changing AUTH_SECRET, which signs everyone out. Using the site renews it.
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/account" },
  callbacks: {
    // After signing in or out, stay on the site's own address (AUTH_URL, when set): locally the
    // callback believes it is on localhost, where the 127.0.0.1 session cookie isn't sent. Only
    // addresses on this site are allowed.
    redirect({ url, baseUrl }) {
      const site = process.env.AUTH_URL ? new URL(process.env.AUTH_URL).origin : baseUrl;
      if (url.startsWith("/")) return `${site}${url}`;
      const target = new URL(url);
      if (target.origin === baseUrl || target.origin === site) {
        return `${site}${target.pathname}${target.search}${target.hash}`;
      }
      return site;
    },
    jwt({ token, profile }) {
      // On sign-in, keep the ORCID iD; the token's subject is Auth.js's own user id.
      if (profile?.sub) token.orcid = profile.sub;
      return token;
    },
    session({ session, token }) {
      const orcidId = typeof token.orcid === "string" ? token.orcid : "";
      session.user.orcid = orcidId;
      session.user.role = roleOf(orcidId);
      return session;
    },
  },
});

/** The ORCID iD as a link: ORCID's guidelines ask that iDs be shown as full URLs. */
export function orcidUrl(orcidId: string): string {
  return `${issuer.replace(/\/$/, "")}/${orcidId}`;
}
