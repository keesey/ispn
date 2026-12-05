const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Whether an id from a URL or a form can be a registration's id. The database's ids are UUIDs,
 * and PostgreSQL fails on anything else, so other values are "not found" before they reach it.
 */
export function isRegistrationId(id: string): boolean {
  return UUID.test(id);
}
