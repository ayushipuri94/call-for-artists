const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2027-01-15" -> "Fri, Jan 15" (computed in UTC so it never shifts a day). */
export function prettyDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${DAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** Today's date (YYYY-MM-DD) in a timezone. */
export const todayIn = (timeZone: string, d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
