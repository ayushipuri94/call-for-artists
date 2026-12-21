import type { Opportunity, OpportunityStatus } from "../../shared/types/opportunity";

/** Column order of the Calls tab. Keep in sync with the Sheet's header row. */
export const CALLS_COLUMNS = [
  "id", "status", "region", "deadline", "title", "organization", "url", "city", "summary",
  "eligibility", "entry_fee", "is_free", "compensation", "type", "format", "mediums", "source",
  "found_at", "first_seen", "last_seen", "sent_in", "alt_key",
] as const;

export function toCallRow(o: Opportunity): string[] {
  const v: Record<(typeof CALLS_COLUMNS)[number], string> = {
    id: o.id,
    status: o.status,
    region: o.region,
    deadline: o.deadline,
    title: o.title,
    organization: o.organization,
    url: o.url,
    city: o.city ?? "",
    summary: o.summary,
    eligibility: o.eligibility ?? "",
    entry_fee: o.entry_fee ?? "",
    is_free: o.isFree ? "yes" : "no",
    compensation: o.compensation ?? "",
    type: o.type ?? "",
    format: o.format ?? "",
    mediums: o.mediums ?? "",
    source: o.source ?? "",
    found_at: o.found_at ?? "",
    first_seen: o.firstSeen,
    last_seen: o.lastSeen,
    sent_in: o.sentIn.join("; "),
    alt_key: o.altKey,
  };
  return CALLS_COLUMNS.map((c) => v[c]);
}

export function fromCallRow(row: string[]): Opportunity {
  const g = (c: (typeof CALLS_COLUMNS)[number]): string => row[CALLS_COLUMNS.indexOf(c)]?.trim() ?? "";
  const opt = (c: (typeof CALLS_COLUMNS)[number]) => (g(c) === "" ? {} : { [c]: g(c) });
  return {
    id: g("id"),
    status: (g("status") || "open") as OpportunityStatus,
    region: g("region") as Opportunity["region"],
    deadline: g("deadline"),
    title: g("title"),
    organization: g("organization"),
    url: g("url"),
    summary: g("summary"),
    ...opt("city"),
    ...opt("eligibility"),
    ...opt("entry_fee"),
    ...opt("compensation"),
    ...opt("type"),
    ...opt("format"),
    ...opt("mediums"),
    ...opt("source"),
    ...opt("found_at"),
    isFree: g("is_free") === "yes",
    firstSeen: g("first_seen"),
    lastSeen: g("last_seen"),
    sentIn: g("sent_in") ? g("sent_in").split(/;\s*/) : [],
    altKey: g("alt_key"),
  } as Opportunity;
}
