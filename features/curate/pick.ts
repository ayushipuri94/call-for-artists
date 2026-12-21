import type { Opportunity } from "../../shared/types/opportunity";

export type { Region } from "../../shared/config/regions";
import type { Region } from "../../shared/config/regions";

export interface PickOptions {
  sendDate: string; // YYYY-MM-DD
  topN: number;
  skipWindowDays: number;
}

export interface Issue {
  id: string; // "2026-12-28-seattle"
  region: Region;
  picks: Opportunity[];
  /** Open, unsent calls left over for later weeks (also shown on the website). */
  leftover: number;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Picks this week's calls for one region from the whole inventory, not just this
 * week's finds. Leftovers from earlier weeks compete with new ones every Monday.
 * Order: free to enter first, then soonest deadline, then found earliest.
 */
export function pickIssue(calls: Opportunity[], region: Region, opts: PickOptions): Issue {
  const id = `${opts.sendDate}-${region}`;
  const cutoff = addDays(opts.sendDate, opts.skipWindowDays);
  const eligible = calls
    .filter(
      (c) =>
        c.status === "open" &&
        (c.region === region || c.region === "remote") &&
        c.deadline >= cutoff &&
        !c.sentIn.some((issue) => issue.endsWith(`-${region}`)),
    )
    .sort(
      (a, b) =>
        Number(b.isFree) - Number(a.isFree) ||
        a.deadline.localeCompare(b.deadline) ||
        a.firstSeen.localeCompare(b.firstSeen) ||
        a.title.localeCompare(b.title),
    );
  const picks = eligible.slice(0, opts.topN);
  return { id, region, picks, leftover: eligible.length - picks.length };
}

/** Records that these calls went out in this issue, so they're never sent to that region again. */
export function markSent(calls: Opportunity[], issue: Issue): Opportunity[] {
  const picked = new Set(issue.picks.map((p) => p.id));
  return calls.map((c) => (picked.has(c.id) && !c.sentIn.includes(issue.id) ? { ...c, sentIn: [...c.sentIn, issue.id] } : c));
}
