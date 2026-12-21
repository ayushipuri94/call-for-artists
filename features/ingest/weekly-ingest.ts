/**
 * The Monday 6 am job: move every row out of the Inbox.
 *   good rows -> Calls (new calls added, re-found calls get last_seen bumped)
 *   bad rows  -> Rejects, with the reason
 *   Inbox     -> emptied, ready for next Sunday
 * Also marks calls whose deadline has passed as expired.
 *
 * Calls and Rejects are written before Inbox rows are removed, so a crash part-way leaves the
 * Inbox intact and a re-run just dedups.
 */
import type { CallRepository, Inbox, RejectLog, SourceList } from "../../shared/storage/ports";
import type { Opportunity } from "../../shared/types/opportunity";
import { ingest, type IngestResult } from "./ingest";

export interface IngestRun {
  today: string; // YYYY-MM-DD
  now: string; // ISO timestamp
  dryRun?: boolean;
}

export interface IngestSummary {
  read: number;
  added: number;
  updated: number;
  rejected: number;
  expired: number;
  totalOpen: number;
  result: IngestResult;
  /** The full list after this run (what was, or in a dry run would be, saved). */
  calls: Opportunity[];
}

export class WeeklyIngest {
  constructor(
    private readonly store: { inbox: Inbox; calls: CallRepository; rejects: RejectLog; sources: SourceList },
    private readonly regionAreas: Record<string, string[]> = {},
  ) {}

  async run(opts: IngestRun): Promise<IngestSummary> {
    const rows = await this.store.inbox.read();
    const filled = rows.filter((r) => Object.values(r).some((v) => v.trim() !== ""));
    const existing = await this.store.calls.all();

    const result = await ingest(filled, {
      today: opts.today,
      now: opts.now,
      knownHosts: await this.store.sources.hosts(),
      existing,
      regionAreas: this.regionAreas,
    });

    const { calls, expired } = WeeklyIngest.merge(existing, result, opts.today);

    if (!opts.dryRun) {
      await this.store.calls.saveAll(calls);
      await this.store.rejects.add(result.rejected, opts.now);
      await this.store.inbox.remove(rows.length);
    }

    return {
      read: filled.length,
      added: result.inserts.length,
      updated: result.updates.length,
      rejected: result.rejected.length,
      expired,
      totalOpen: calls.filter((o) => o.status === "open").length,
      result,
      calls,
    };
  }

  /** Apply inserts/updates, expire past deadlines, and order open-first by deadline. */
  static merge(existing: Opportunity[], result: IngestResult, today: string): { calls: Opportunity[]; expired: number } {
    const byId = new Map(existing.map((o) => [o.id, { ...o }]));
    for (const o of [...result.updates, ...result.inserts]) byId.set(o.id, o);
    let expired = 0;
    for (const o of byId.values()) {
      if (o.status === "open" && o.deadline < today) {
        o.status = "expired";
        expired++;
      }
    }
    const calls = [...byId.values()].sort(
      (a, b) => (a.status === b.status ? 0 : a.status === "open" ? -1 : 1) || a.deadline.localeCompare(b.deadline),
    );
    return { calls, expired };
  }
}
