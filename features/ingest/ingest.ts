import { InboxRow, type Opportunity } from "../../shared/types/opportunity";
import { cleanUrl, hostOf, isFreeEntry, normalizeDate, shortHash, squash } from "./normalize";

export interface IngestContext {
  /** Today's date in the region's timezone, YYYY-MM-DD. */
  today: string;
  /** Hosts from the source list. Calls on other hosts are kept but flagged for review. */
  knownHosts: string[];
  /** Region -> towns that count as that region. A city outside its region is flagged. */
  regionAreas?: Record<string, string[]>;
  /** Calls already stored, for dedup. */
  existing: Opportunity[];
  now: string; // ISO timestamp
}

export interface Rejected {
  rowNumber: number; // 1-based, matching the Sheet (header is row 1)
  row: Record<string, unknown>;
  reasons: string[];
}

export interface IngestResult {
  inserts: Opportunity[];
  updates: Opportunity[]; // re-found calls; lastSeen bumped
  rejected: Rejected[];
  warnings: { rowNumber: number; message: string }[];
}

/** Turns empty strings from the Sheet into missing values, so optional columns validate. */
function blankToUndefined(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    const key = k.trim().toLowerCase();
    if (typeof v === "string") {
      const t = v.trim();
      if (t === "") continue;
      out[key] = key === "region" ? t.toLowerCase() : key === "deadline" || key === "found_at" ? normalizeDate(t) : t;
    } else if (v !== null && v !== undefined) {
      out[key] = v;
    }
  }
  return out;
}

function isRealDate(d: string): boolean {
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(d);
}

export async function ingest(rawRows: Record<string, unknown>[], ctx: IngestContext): Promise<IngestResult> {
  const result: IngestResult = { inserts: [], updates: [], rejected: [], warnings: [] };
  const byId = new Map(ctx.existing.map((o) => [o.id, o]));
  const byAlt = new Map(ctx.existing.map((o) => [o.altKey, o]));
  const batch = new Set<string>();
  const known = new Set(ctx.knownHosts.map((h) => h.toLowerCase().replace(/^www\./, "")));

  for (const [i, raw] of rawRows.entries()) {
    const rowNumber = i + 2;
    const parsed = InboxRow.safeParse(blankToUndefined(raw));
    if (!parsed.success) {
      result.rejected.push({
        rowNumber,
        row: raw,
        reasons: parsed.error.issues.map((e) => `${e.path.join(".") || "row"}: ${e.message}`),
      });
      continue;
    }
    const row = parsed.data;

    if (!isRealDate(row.deadline)) {
      result.rejected.push({ rowNumber, row: raw, reasons: [`deadline: ${row.deadline} is not a real date`] });
      continue;
    }
    if (row.deadline < ctx.today) {
      result.rejected.push({ rowNumber, row: raw, reasons: [`deadline: ${row.deadline} has passed`] });
      continue;
    }

    let url: string;
    try {
      url = cleanUrl(row.url);
    } catch {
      result.rejected.push({ rowNumber, row: raw, reasons: ["url: could not be parsed"] });
      continue;
    }
    const host = hostOf(url);
    if (![...known].some((k) => host === k || host.endsWith(`.${k}`))) {
      result.warnings.push({ rowNumber, message: `url host ${host} is not on the source list` });
    }

    if (row.city && row.region !== "remote" && ctx.regionAreas?.[row.region]) {
      const areas = ctx.regionAreas[row.region]!.map(squash);
      if (!areas.includes(squash(row.city))) {
        result.warnings.push({ rowNumber, message: `city ${row.city} is outside the ${row.region} area` });
      }
    }

    const altKey = await shortHash(`${squash(row.organization)}|${squash(row.title)}|${row.deadline}`);
    // One page can list several calls (a gallery's "news" page). The id is the link, unless another call with a
    // different title and deadline already has that link: then the title is part of the id too.
    // A reworded title for the same call keeps its deadline, so it still matches the first one.
    const urlId = await shortHash(url);
    const sameUrl = byId.get(urlId);
    const id = sameUrl && squash(sameUrl.title) !== squash(row.title) && sameUrl.deadline !== row.deadline
      ? await shortHash(`${url}#${squash(row.title)}`)
      : urlId;
    const match = byId.get(id) ?? byAlt.get(altKey);

    if (match && batch.has(match.id)) {
      result.warnings.push({ rowNumber, message: `duplicate of another row in this batch: ${row.title}` });
      continue;
    }
    if (match) {
      const updated: Opportunity = { ...match, lastSeen: ctx.now };
      result.updates.push(updated);
      continue;
    }

    const opp: Opportunity = {
      ...row,
      url,
      id,
      altKey,
      isFree: isFreeEntry(row.entry_fee),
      status: "open",
      firstSeen: ctx.now,
      lastSeen: ctx.now,
      sentIn: [],
    };
    result.inserts.push(opp);
    // Catch duplicates inside the same batch too.
    batch.add(id);
    byId.set(id, opp);
    byAlt.set(altKey, opp);
  }
  return result;
}
