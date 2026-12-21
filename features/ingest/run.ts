/**
 * The Monday job: move every row out of the Inbox.
 *   good rows  -> Calls (new calls added, re-found calls get last_seen bumped)
 *   bad rows   -> Rejects, with the reason
 *   Inbox      -> emptied, ready for next Sunday
 * Also marks calls whose deadline has passed as expired.
 *
 * Order matters: Calls and Rejects are written before the Inbox rows are deleted,
 * so a crash part-way leaves the Inbox intact and a re-run just dedups.
 */
import type { SheetsClient } from "../../shared/sheets/client";
import type { Opportunity } from "../../shared/types/opportunity";
import { CALLS_COLUMNS, fromCallRow, toCallRow } from "./calls-sheet";
import { ingest, type IngestResult } from "./ingest";

const INBOX_COLUMNS = [
  "title", "organization", "url", "deadline", "region", "city", "summary", "eligibility",
  "entry_fee", "compensation", "type", "format", "mediums", "source", "found_at",
] as const;

const lastCol = String.fromCharCode(64 + CALLS_COLUMNS.length); // "V"

export interface RunOptions {
  today: string; // YYYY-MM-DD, Pacific
  now: string; // ISO timestamp
  regionAreas?: Record<string, string[]>;
  dryRun?: boolean;
}

export interface RunSummary {
  read: number;
  added: number;
  updated: number;
  rejected: number;
  expired: number;
  totalOpen: number;
  result: IngestResult;
}

export async function runWeeklyIngest(sheets: SheetsClient, opts: RunOptions): Promise<RunSummary> {
  const [header = [], ...rawRows] = await sheets.getValues("Inbox!A1:O");
  // Rows Muse left fully blank are ignored, but still counted so we delete exactly what we read.
  const rowCount = rawRows.length;
  const records = rawRows.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] ?? ""])));
  const nonBlank = records.filter((r) => Object.values(r).some((v) => String(v).trim() !== ""));

  const existing = (await sheets.getValues(`Calls!A2:${lastCol}`)).filter((r) => r[0]).map(fromCallRow);
  const sourceRows = await sheets.getValues("Sources!A2:D");
  const knownHosts = sourceRows
    .map((r) => r[3] ?? "")
    .filter((u) => u.startsWith("http"))
    .map((u) => new URL(u).hostname);

  const result = await ingest(nonBlank, {
    today: opts.today,
    now: opts.now,
    knownHosts,
    existing,
    ...(opts.regionAreas ? { regionAreas: opts.regionAreas } : {}),
  });

  const byId = new Map<string, Opportunity>(existing.map((o) => [o.id, o]));
  for (const u of result.updates) byId.set(u.id, u);
  for (const n of result.inserts) byId.set(n.id, n);

  let expired = 0;
  for (const o of byId.values()) {
    if (o.status === "open" && o.deadline < opts.today) {
      o.status = "expired";
      expired++;
    }
  }

  // Open calls first, soonest deadline first, so the tab reads like a to-do list.
  const all = [...byId.values()].sort(
    (a, b) => (a.status === b.status ? 0 : a.status === "open" ? -1 : 1) || a.deadline.localeCompare(b.deadline),
  );

  if (!opts.dryRun) {
    if (all.length) await sheets.updateValues("Calls!A2", all.map(toCallRow));
    if (existing.length > all.length) await sheets.clear(`Calls!A${all.length + 2}:${lastCol}`);
    await sheets.appendValues(
      "Rejects!A1",
      result.rejected.map((r) => [
        opts.now,
        r.rowNumber,
        r.reasons.join("; "),
        ...INBOX_COLUMNS.map((c) => String(r.row[c] ?? "")),
      ]),
    );
    await sheets.deleteRows("Inbox", 1, 1 + rowCount);
  }

  return {
    read: nonBlank.length,
    added: result.inserts.length,
    updated: result.updates.length,
    rejected: result.rejected.length,
    expired,
    totalOpen: all.filter((o) => o.status === "open").length,
    result,
  };
}
