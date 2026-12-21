/**
 * How a call is described to readers. The website card, the email card and the plain-text email
 * all use this, so wording ("Free to enter", "Deadline Fri, Jan 15", "Org · City") stays identical.
 */
import { regionLabel, type RegionCode } from "../../shared/config/regions";
import { prettyDate } from "../../shared/dates";
import type { Opportunity } from "../../shared/types/opportunity";

export interface CallView {
  id: string;
  title: string;
  url: string;
  summary: string;
  where: string; // "4Culture · Bellevue"
  deadline: string; // "Deadline Fri, Jan 15"
  isFree: boolean;
  fee: string; // "Free to enter" | "Entry fee: 35 USD" | ""
  compensation: string;
}

export function callView(o: Opportunity): CallView {
  return {
    id: o.id,
    title: o.title,
    url: o.url,
    summary: o.summary,
    where: [o.organization, o.city ?? (o.region === "remote" ? regionLabel("remote") : "")].filter(Boolean).join(" · "),
    deadline: `Deadline ${prettyDate(o.deadline)}`,
    isFree: o.isFree,
    fee: o.isFree ? "Free to enter" : o.entry_fee ? `Entry fee: ${o.entry_fee}` : "",
    compensation: o.compensation ?? "",
  };
}

/** Open calls listed under one place (a city, or "remote"), soonest deadline first. */
export function openCallsIn(calls: Opportunity[], place: RegionCode, today: string): Opportunity[] {
  return calls
    .filter((c) => c.status === "open" && c.deadline >= today && c.region === place)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
}
