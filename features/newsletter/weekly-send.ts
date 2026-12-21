/**
 * The Monday 9 am job: for each city, pick this week's calls, email every active subscriber,
 * and record what went out.
 *
 * Safe to re-run: the send log records each (issue, email); a re-run skips anyone already sent.
 * Calls are marked as sent to a city once its issue reached at least one subscriber.
 */
import { REGION_KEYS, type Region } from "../../shared/config/regions";
import { schedule, topNFor } from "../../shared/config/schedule";
import type { CallRepository, IssueLog, SendLog, SendRecord } from "../../shared/storage/ports";
import type { Opportunity } from "../../shared/types/opportunity";
import type { SubscriberStore } from "../../shared/types/subscriber";
import { markSent, pickIssue, type Issue } from "../curate/pick";
import { unsubscribeUrl } from "../unsubscribe/handler";
import type { Mailer } from "./mailer";
import { renderIssueEmail } from "./template";

export interface SendConfig {
  siteUrl: string;
  mailingAddress: string;
  /** Pause between emails, ms (SES rate limit). */
  pauseMs?: number;
}

export interface SendRun {
  sendDate: string; // YYYY-MM-DD
  now: () => string;
  dryRun?: boolean;
  /** Test send: email only this address, record nothing. */
  onlyTo?: string;
}

export interface RegionReport {
  issue: Issue;
  recipients: number;
  sent: number;
  skipped: number;
  failed: { email: string; error: string }[];
}

interface Recipient {
  email: string;
  unsubscribeToken: string;
}

export class WeeklySend {
  constructor(
    private readonly store: { calls: CallRepository; subscribers: SubscriberStore; sends: SendLog; issues: IssueLog },
    private readonly mailer: Mailer,
    private readonly config: SendConfig,
  ) {}

  async run(opts: SendRun): Promise<RegionReport[]> {
    let calls = await this.store.calls.all();
    const alreadySent = await this.store.sends.sentKeys();
    const reports: RegionReport[] = [];
    const recordable = !opts.dryRun && !opts.onlyTo;

    for (const region of REGION_KEYS) {
      const issue = pickIssue(calls, region, { sendDate: opts.sendDate, topN: topNFor(region), skipWindowDays: schedule.skipWindowDays });
      const report = await this.sendIssue(region, issue, alreadySent, opts);
      reports.push(report);

      if (recordable && report.sent + report.skipped > 0) {
        calls = markSent(calls, issue);
        await this.store.issues.record({
          issueId: issue.id, region, sendDate: opts.sendDate, callIds: issue.picks.map((p) => p.id), recipients: report.sent + report.skipped,
        });
      }
    }

    if (recordable) await this.store.calls.saveAll(calls);
    return reports;
  }

  private async recipients(region: Region, onlyTo?: string): Promise<Recipient[]> {
    return onlyTo ? [{ email: onlyTo, unsubscribeToken: "test" }] : this.store.subscribers.listActive(region);
  }

  private async sendIssue(region: Region, issue: Issue, alreadySent: Set<string>, opts: SendRun): Promise<RegionReport> {
    const report: RegionReport = { issue, recipients: 0, sent: 0, skipped: 0, failed: [] };
    if (issue.picks.length === 0) return report;

    const people = await this.recipients(region, opts.onlyTo);
    report.recipients = people.length;
    const log: SendRecord[] = [];

    for (const person of people) {
      if (!opts.onlyTo && alreadySent.has(`${issue.id}|${person.email}`)) {
        report.skipped++;
        continue;
      }
      if (opts.dryRun) {
        report.sent++;
        continue;
      }
      const result = await this.sendOne(region, issue.picks, issue.id, person);
      if (result.ok) report.sent++;
      else report.failed.push({ email: person.email, error: result.error });
      log.push({ issueId: issue.id, email: person.email, status: result.ok ? "sent" : "failed", at: opts.now(), ...(result.ok ? {} : { error: result.error.slice(0, 300) }) });

      // Write the log in small batches so a crash loses little.
      if (log.length >= 25 && !opts.onlyTo) await this.store.sends.record(log.splice(0));
      if (this.config.pauseMs) await new Promise((r) => setTimeout(r, this.config.pauseMs));
    }
    if (!opts.onlyTo) await this.store.sends.record(log);
    return report;
  }

  private async sendOne(region: Region, picks: Opportunity[], issueId: string, person: Recipient): Promise<{ ok: true } | { ok: false; error: string }> {
    const unsub = unsubscribeUrl(this.config.siteUrl, person.unsubscribeToken);
    const email = renderIssueEmail({
      issueId, region, picks, siteUrl: this.config.siteUrl, unsubscribeUrl: unsub, mailingAddress: this.config.mailingAddress,
    });
    try {
      await this.mailer.send({
        to: person.email,
        ...email,
        headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
}
