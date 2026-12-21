/**
 * Business events, mirrored into Cloudflare Workers Analytics Engine so Cloudflare's own
 * dashboards can chart them. The Sheet stays the record; this is a copy for charts.
 *
 * Every data point in the dataset (art_calls) has the same shape:
 *   index1  kind
 *   blob1   kind      view | form_focus | submit_click | signup | unsubscribe | email_click |
 *                     run | email_sent | email_failed | active_subscribers | open_calls
 *   blob2   source    site or utm tag ("direct" if none)
 *   blob3   channel   AI assistants | Search engines | Social media | Email | Other websites | Direct or hidden
 *   blob4   country   two-letter code
 *   blob5   region    seattle | vancouver
 *   blob6   page      path on the site
 *   blob7   detail    job name, call id or issue id
 *   blob8   session   one per browser tab, to count unique people
 *   double1 value     1 per event, or the number for a daily count
 *   double2 ok        1 ok, 0 failed (runs only)
 * No email addresses or IPs are written.
 */
import type { EventDetail, EventKind, EventLog, RunLog, SendLog, SendRecord, Storage } from "../../shared/storage/ports";
import { channelOf } from "./channels";

export interface MetricPoint {
  kind: string;
  source?: string;
  country?: string;
  region?: string;
  page?: string;
  detail?: string;
  session?: string;
  value?: number;
  ok?: boolean;
}

export interface MetricsSink {
  write(p: MetricPoint): void;
}

/** The binding type Cloudflare gives a Worker for an Analytics Engine dataset. */
export interface AnalyticsEngineDataset {
  writeDataPoint(p: { indexes?: string[]; blobs?: string[]; doubles?: number[] }): void;
}

export class AnalyticsEngineSink implements MetricsSink {
  constructor(private readonly dataset: AnalyticsEngineDataset) {}
  write(p: MetricPoint): void {
    const source = p.source || (p.kind === "view" || p.kind === "signup" ? "direct" : "");
    try {
      this.dataset.writeDataPoint({
        indexes: [p.kind],
        blobs: [p.kind, source, source ? channelOf(source) : "", p.country ?? "", p.region ?? "", p.page ?? "", p.detail ?? "", p.session ?? ""],
        doubles: [p.value ?? 1, p.ok === false ? 0 : 1],
      });
    } catch {
      // Charts are a nice-to-have: never let them break a request.
    }
  }
}

export const noMetrics: MetricsSink = { write: () => undefined };

/** Storage whose event, run and send logs also write to the metrics sink. Nothing else changes. */
export function withMetrics(storage: Storage, sink: MetricsSink): Storage {
  const events: EventLog = {
    record: (kind: EventKind, at: string, d: EventDetail = {}) => {
      sink.write({
        kind: kind === "click" ? "email_click" : kind,
        ...(d.source !== undefined ? { source: d.source } : {}),
        ...(d.country ? { country: d.country } : {}),
        ...(d.region ? { region: d.region } : {}),
        ...(d.page ? { page: d.page } : {}),
        ...(d.callId || d.issueId ? { detail: d.callId || d.issueId } : {}),
        ...(d.session ? { session: d.session } : {}),
      });
      return storage.events.record(kind, at, d);
    },
  };
  const runs: RunLog = {
    record: (at, job, ok, summary) => {
      sink.write({ kind: "run", detail: job, ok });
      return storage.runs.record(at, job, ok, summary);
    },
  };
  const sends: SendLog = {
    sentKeys: () => storage.sends.sentKeys(),
    record: (entries: SendRecord[]) => {
      for (const e of entries) sink.write({ kind: e.status === "sent" ? "email_sent" : "email_failed", detail: e.issueId });
      return storage.sends.record(entries);
    },
  };
  return { ...storage, events, runs, sends };
}
