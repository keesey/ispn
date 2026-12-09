import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "./client.ts";
import * as t from "./schema.ts";

/**
 * Accounts from the old RegNum, and how people signed in here with ORCID take them over, so that
 * the submissions those accounts made are theirs (schema.ts, legacyAccounts):
 *
 * - by email: they ask for a link to be sent to the address on file (requestLegacyClaim) and
 *   open it while signed in (redeemLegacyClaim);
 * - by their ORCID record: it lists the address on file, verified by ORCID, so they have shown
 *   ORCID that they control it (claimableByEmails, claimLegacyAccountByOrcid);
 * - or an administrator links the account (linkLegacyAccount), for an address that no longer
 *   works or a submitter the old database had no account for.
 *
 * Registrations keep the old submitter id (`legacy-user:<id>`); a person's submitter ids are
 * their own and those of the accounts they hold (submitterIds).
 */

/** The submitter id the importer gives an old account's registrations. */
export const legacySubmitterId = (accountId: number) => `legacy-user:${accountId}`;

/** How long a claim link works. */
export const CLAIM_LINK_LIFETIME_MS = 60 * 60 * 1000;

/** How many claim links one person may ask for in a day: each one sends an email. */
export const MAX_CLAIM_REQUESTS_PER_DAY = 5;

/** Why a claim or link failed: for pages to say in their own words. */
export type LegacyClaimErrorCode =
  | "too-many-requests"
  | "not-your-link"
  | "link-used"
  | "link-expired"
  | "already-claimed"
  | "held-by-someone-else"
  | "no-such-account"
  | "not-on-orcid-record";

export class LegacyClaimError extends Error {
  readonly code: LegacyClaimErrorCode;

  constructor(code: LegacyClaimErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export type LegacyAccount = typeof t.legacyAccounts.$inferSelect;

/** An old account as the importer gives it. */
export interface LegacyAccountImport {
  id: number;
  email?: string;
  given?: string;
  family?: string;
  institution?: string;
  lastSignInAt?: Date;
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Adds the old accounts, or updates their details: claims made since an earlier import stay.
 * Returns how many there were.
 */
export async function upsertLegacyAccounts(
  db: Db,
  accounts: readonly LegacyAccountImport[],
): Promise<number> {
  if (!accounts.length) return 0;
  const rows = accounts.map((a) => ({
    id: a.id,
    email: a.email ? normalizeEmail(a.email) : null,
    given: a.given ?? null,
    family: a.family ?? null,
    institution: a.institution ?? null,
    lastSignInAt: a.lastSignInAt ?? null,
  }));
  await db
    .insert(t.legacyAccounts)
    .values(rows)
    .onConflictDoUpdate({
      target: t.legacyAccounts.id,
      set: {
        email: sql`excluded.email`,
        given: sql`excluded.given`,
        family: sql`excluded.family`,
        institution: sql`excluded.institution`,
        lastSignInAt: sql`excluded.last_sign_in_at`,
      },
    });
  return rows.length;
}

/** The old accounts a person holds. */
export async function legacyAccountsOf(db: Db, actor: string): Promise<LegacyAccount[]> {
  return db
    .select()
    .from(t.legacyAccounts)
    .where(eq(t.legacyAccounts.claimedBy, actor))
    .orderBy(t.legacyAccounts.id);
}

/** Every submitter id whose registrations are a person's: their own, then their old accounts'. */
export async function submitterIds(db: Db, actor: string): Promise<string[]> {
  const held = await db
    .select({ id: t.legacyAccounts.id })
    .from(t.legacyAccounts)
    .where(eq(t.legacyAccounts.claimedBy, actor));
  return [actor, ...held.map(({ id }) => legacySubmitterId(id))];
}

/**
 * Starts a claim by email: if an unclaimed old account has this address, a one-time token for it,
 * to be sent there as a link; otherwise undefined. Callers must answer the same either way, so
 * the form can't be used to find out who had an account. A LegacyClaimError if the person has
 * asked too often.
 */
export async function requestLegacyClaim(
  db: Db,
  actor: string,
  email: string,
): Promise<{ token: string; account: LegacyAccount; expiresAt: Date } | undefined> {
  const now = new Date();
  const [{ recent }] = (await db
    .select({ recent: sql<number>`count(*)::int` })
    .from(t.legacyClaimTokens)
    .where(
      and(
        eq(t.legacyClaimTokens.requestedBy, actor),
        gt(t.legacyClaimTokens.createdAt, new Date(now.getTime() - 24 * 60 * 60 * 1000)),
      ),
    )) as [{ recent: number }];
  if (recent >= MAX_CLAIM_REQUESTS_PER_DAY) {
    throw new LegacyClaimError("too-many-requests", "Too many requests today.");
  }

  const [account] = await db
    .select()
    .from(t.legacyAccounts)
    .where(
      and(eq(t.legacyAccounts.email, normalizeEmail(email)), isNull(t.legacyAccounts.claimedBy)),
    );
  if (!account) return undefined;

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + CLAIM_LINK_LIFETIME_MS);
  await db.insert(t.legacyClaimTokens).values({
    tokenHash: hash(token),
    accountId: account.id,
    requestedBy: actor,
    expiresAt,
  });
  return { token, account, expiresAt };
}

/**
 * Finishes a claim by email: the account the token is for becomes the person's, if they asked for
 * it, the link is unused and in time, and no one has claimed the account meanwhile. Otherwise a
 * LegacyClaimError.
 */
export async function redeemLegacyClaim(
  db: Db,
  actor: string,
  token: string,
): Promise<LegacyAccount> {
  return db.transaction(async (tx) => {
    const [claim] = await tx
      .select()
      .from(t.legacyClaimTokens)
      .where(eq(t.legacyClaimTokens.tokenHash, hash(token)))
      .for("update");
    if (!claim || claim.requestedBy !== actor) {
      throw new LegacyClaimError("not-your-link", "No such link for this person.");
    }
    if (claim.usedAt) throw new LegacyClaimError("link-used", "The link has been used.");
    if (claim.expiresAt < new Date()) {
      throw new LegacyClaimError("link-expired", "The link has expired.");
    }
    await tx
      .update(t.legacyClaimTokens)
      .set({ usedAt: new Date() })
      .where(eq(t.legacyClaimTokens.tokenHash, claim.tokenHash));

    const [account] = await tx
      .update(t.legacyAccounts)
      .set({ claimedBy: actor, claimedAt: new Date(), claimMethod: "email", linkedBy: null })
      .where(and(eq(t.legacyAccounts.id, claim.accountId), isNull(t.legacyAccounts.claimedBy)))
      .returning();
    if (!account) throw new LegacyClaimError("already-claimed", "The account has been claimed.");
    return account;
  });
}

/**
 * The unclaimed old accounts with any of these addresses: for someone whose ORCID record lists
 * them, verified.
 */
export async function claimableByEmails(
  db: Db,
  emails: readonly string[],
): Promise<LegacyAccount[]> {
  if (!emails.length) return [];
  return db
    .select()
    .from(t.legacyAccounts)
    .where(
      and(
        inArray(t.legacyAccounts.email, emails.map(normalizeEmail)),
        isNull(t.legacyAccounts.claimedBy),
      ),
    )
    .orderBy(t.legacyAccounts.id);
}

/**
 * Claims an old account for someone whose ORCID record lists its address, verified: `emails` are
 * those addresses, as ORCID gives them now (the caller fetches them; this doesn't trust a form).
 * A LegacyClaimError if the account doesn't have one of them, or has been claimed.
 */
export async function claimLegacyAccountByOrcid(
  db: Db,
  actor: string,
  accountId: number,
  emails: readonly string[],
): Promise<LegacyAccount> {
  const verified = emails.map(normalizeEmail);
  const [account] = await db
    .update(t.legacyAccounts)
    .set({ claimedBy: actor, claimedAt: new Date(), claimMethod: "orcid", linkedBy: null })
    .where(
      and(
        eq(t.legacyAccounts.id, accountId),
        isNull(t.legacyAccounts.claimedBy),
        verified.length ? inArray(t.legacyAccounts.email, verified) : sql`false`,
      ),
    )
    .returning();
  if (account) return account;
  const [current] = await db
    .select({ claimedBy: t.legacyAccounts.claimedBy })
    .from(t.legacyAccounts)
    .where(eq(t.legacyAccounts.id, accountId));
  if (current?.claimedBy) throw new LegacyClaimError("already-claimed", "Already claimed.");
  throw new LegacyClaimError("not-on-orcid-record", "The address isn't on the ORCID record.");
}

/**
 * An administrator's link from an old account to a person, or its removal (`actor` null). For an
 * address that no longer works, or a submitter without an old account. Replaces an existing link
 * only when `replace` is set. Otherwise a LegacyClaimError.
 */
export async function linkLegacyAccount(
  db: Db,
  link: { accountId: number; actor: string | null; by: string; replace?: boolean },
): Promise<LegacyAccount> {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(t.legacyAccounts)
      .where(eq(t.legacyAccounts.id, link.accountId))
      .for("update");
    if (!current)
      throw new LegacyClaimError("no-such-account", `No old account ${link.accountId}.`);
    if (current.claimedBy && current.claimedBy !== link.actor && link.actor && !link.replace) {
      throw new LegacyClaimError(
        "held-by-someone-else",
        `Old account ${link.accountId} belongs to ${current.claimedBy}.`,
      );
    }
    const [account] = await tx
      .update(t.legacyAccounts)
      .set(
        link.actor
          ? {
              claimedBy: link.actor,
              claimedAt: new Date(),
              claimMethod: "admin",
              linkedBy: link.by,
            }
          : { claimedBy: null, claimedAt: null, claimMethod: null, linkedBy: null },
      )
      .where(eq(t.legacyAccounts.id, link.accountId))
      .returning();
    return account!;
  });
}

/** Every old account, with how many registrations each submitted, for administrators. */
export async function loadLegacyAccounts(
  db: Db,
): Promise<(LegacyAccount & { registrations: number; unfinished: number })[]> {
  const counts = await db
    .select({
      submitterId: t.registrations.submitterId,
      registrations: sql<number>`count(*)::int`,
      unfinished: sql<number>`(count(*) filter (where ${t.registrations.status} in ('draft', 'submitted', 'returned')))::int`,
    })
    .from(t.registrations)
    .where(sql`${t.registrations.submitterId} like 'legacy-user:%'`)
    .groupBy(t.registrations.submitterId);
  const bySubmitter = new Map(counts.map((c) => [c.submitterId, c]));
  const accounts = await db.select().from(t.legacyAccounts).orderBy(t.legacyAccounts.id);
  return accounts.map((a) => ({
    ...a,
    registrations: bySubmitter.get(legacySubmitterId(a.id))?.registrations ?? 0,
    unfinished: bySubmitter.get(legacySubmitterId(a.id))?.unfinished ?? 0,
  }));
}
