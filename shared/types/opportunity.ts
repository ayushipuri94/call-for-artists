import { z } from "zod";
import { isRegion, type RegionCode as Code } from "../config/regions";

/**
 * The hand-off contract: one row Muse (or any scraper) writes to the Inbox tab.
 * Everything downstream depends only on this shape, so the scraper is swappable.
 */
/** A city key from shared/config/regions.ts, or "remote". */
export const RegionCode = z.custom<Code>((v) => typeof v === "string" && (v === "remote" || isRegion(v)), {
  message: "must be a city from shared/config/regions.ts, or remote",
});
export type RegionCode = Code;

export const OpportunityType = z.enum([
  "exhibition",
  "grant",
  "residency",
  "public-art",
  "commission",
  "competition",
  "market",
  "other",
]);

export const Format = z.enum(["in-person", "online", "hybrid"]);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date like 2027-02-14");

export const InboxRow = z.object({
  title: z.string().min(3).max(200),
  organization: z.string().min(2).max(200),
  url: z.string().url(),
  deadline: isoDate, // interpreted in the region's timezone
  region: RegionCode,
  city: z.string().max(100).optional(),
  summary: z.string().min(10).max(200),
  eligibility: z.string().max(300).optional(),
  entry_fee: z.string().max(50).optional(), // "0" or "35 USD"
  compensation: z.string().max(100).optional(),
  type: OpportunityType.optional(),
  format: Format.optional(),
  mediums: z.string().max(200).optional(), // "painting; mural"
  source: z.string().max(200).optional(), // where it was found, if not the org's site
  found_at: isoDate.optional(), // the Sunday Muse found it
});
export type InboxRow = z.infer<typeof InboxRow>;

export type OpportunityStatus = "open" | "expired" | "removed";

/** What we store after ingest. */
export interface Opportunity extends InboxRow {
  id: string; // hash of cleaned URL
  altKey: string; // hash of org + title + deadline, catches the same call on two sites
  isFree: boolean;
  status: OpportunityStatus;
  firstSeen: string;
  lastSeen: string;
  /** Issue ids this call went out in, e.g. "2026-12-28-seattle". */
  sentIn: string[];
}
