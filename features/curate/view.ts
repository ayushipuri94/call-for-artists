/**
 * How a call is described to readers. The website card, the email card and the plain-text email
 * all use this, so wording ("Free to enter", "Deadline Fri, Jan 15", "Org · City") stays identical.
 */
import { CATEGORIES, MIN_CALLS, inCategory, type Category } from "../../shared/config/categories";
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
  /** What art it accepts, e.g. "Painting, drawing, collage" or "All mediums". Empty if unknown. */
  accepts: string;
}

/** Tidy Muse's mediums text: "painting; mural" -> "Painting, mural"; "all media" -> "All mediums". */
export function acceptsLabel(mediums?: string): string {
  const m = (mediums ?? "").trim();
  if (!m) return "";
  if (/^(all|any)\b.*(media|mediums?|disciplines?)$|^visual art,? all mediums$/i.test(m)) return "All mediums";
  const parts = m.split(/\s*[;,]\s*/).filter(Boolean);
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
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
    accepts: acceptsLabel(o.mediums),
  };
}

/** Open calls listed under one place (a city, or "remote"), soonest deadline first. */
export function openCallsIn(calls: Opportunity[], place: RegionCode, today: string): Opportunity[] {
  return calls
    .filter((c) => c.status === "open" && c.deadline >= today && c.region === place)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
}

/** Open calls in a place that belong to one browse-by category (see shared/config/categories). */
export function openCallsInCategory(calls: Opportunity[], place: RegionCode, c: Category, today: string): Opportunity[] {
  return openCallsIn(calls, place, today).filter((o) => inCategory(c, o));
}

/** The browse-by pages a place has right now: only categories with at least MIN_CALLS open calls. */
export function liveCategories(calls: Opportunity[], place: RegionCode, today: string): { category: Category; count: number }[] {
  return CATEGORIES.map((category) => ({ category, count: openCallsInCategory(calls, place, category, today).length })).filter(
    (x) => x.count >= MIN_CALLS,
  );
}
