/** "7 June 2020"; "June 2020" or "2020" for a partial date (ISO 8601: "2020-06-07"). */
export function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  if (!month) return String(year);
  return new Intl.DateTimeFormat("en-GB", {
    ...(day ? { day: "numeric" } : {}),
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, month - 1, day ?? 1)));
}
