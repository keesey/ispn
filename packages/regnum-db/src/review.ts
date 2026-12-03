import type { Registration, RegistrationStatus } from "@ispn/regnum-schema";
import { and, eq, inArray, max, sql } from "drizzle-orm";
import type { Db } from "./client.ts";
import { loadRegistrations } from "./registrations.ts";
import * as t from "./schema.ts";

/**
 * The review workflow (packages/regnum-schema, RegistrationStatus): what reviewers see and the
 * changes of status they make.
 */

/**
 * The registrations with these statuses, everything included, most recently changed first: for
 * reviewers, who see private submissions too.
 */
export async function loadForReview(
  db: Db,
  statuses: readonly RegistrationStatus[],
): Promise<Registration[]> {
  const registrations = await loadRegistrations(db, inArray(t.registrations.status, [...statuses]));
  const lastChange = (r: Registration) => r.history.at(-1)?.at ?? "";
  return registrations.sort(
    (a, b) =>
      lastChange(b).localeCompare(lastChange(a)) || (b.number?.value ?? 0) - (a.number?.value ?? 0),
  );
}

/** How many registrations have each status. */
export async function countByStatus(db: Db): Promise<Partial<Record<RegistrationStatus, number>>> {
  const rows = await db
    .select({ status: t.registrations.status, count: sql<number>`count(*)::int` })
    .from(t.registrations)
    .groupBy(t.registrations.status);
  return Object.fromEntries(rows.map((row) => [row.status, row.count]));
}

/**
 * The changes reviewers make, from each status (Art. 8.1; App. A): a submission is registered
 * (temporary number), returned to its submitter, or rejected; a registered name is published
 * (permanent number) once its work is, or withdrawn at its authors' request (Art. 8.2).
 */
export const REVIEW_TRANSITIONS: Partial<Record<RegistrationStatus, RegistrationStatus[]>> = {
  submitted: ["registered", "returned", "rejected"],
  registered: ["published", "withdrawn"],
};

export class TransitionError extends Error {}

/**
 * Changes a registration's status and records the change, in one transaction. Registering gives
 * it a number if it has none (the next unused one; numbers are never reused) and the date;
 * publishing makes the number permanent. Returns the registration's number.
 */
export async function changeStatus(
  db: Db,
  change: { id: string; to: RegistrationStatus; by: string; comment?: string },
): Promise<number | null> {
  return db.transaction(async (tx) => {
    // Lock the row, so two reviewers can't act on it at once.
    const [current] = await tx
      .select({ status: t.registrations.status, number: t.registrations.number })
      .from(t.registrations)
      .where(eq(t.registrations.id, change.id))
      .for("update");
    if (!current) throw new TransitionError("No such registration");
    if (!REVIEW_TRANSITIONS[current.status]?.includes(change.to)) {
      throw new TransitionError(`A ${current.status} registration can't become ${change.to}`);
    }

    let number = current.number;
    if (change.to === "registered" && number === null) {
      // Serialize number assignment across transactions.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('regnum:registration_number'))`);
      const [{ highest }] = (await tx
        .select({ highest: max(t.registrations.number) })
        .from(t.registrations)) as [{ highest: number | null }];
      number = (highest ?? 0) + 1;
    }
    const today = new Date().toISOString().slice(0, 10);
    await tx
      .update(t.registrations)
      .set({
        status: change.to,
        number,
        ...(change.to === "published" ? { numberPermanent: true } : {}),
        ...(change.to === "registered" ? { registeredOn: today } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(t.registrations.id, change.id), eq(t.registrations.status, current.status)));
    await tx.insert(t.statusEvents).values({
      registrationId: change.id,
      at: new Date(),
      from: current.status,
      to: change.to,
      by: change.by,
      comment: change.comment?.trim() || null,
    });
    return number;
  });
}
