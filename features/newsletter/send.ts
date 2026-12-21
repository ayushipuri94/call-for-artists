/**
 * The Monday 9 am job: for each region, pick this week's calls, email every active
 * subscriber, and record what went out.
 *
 * Safe to re-run: the Sends tab records each (issue, email). A re-run after a crash
 * skips anyone already sent and only retries the rest. Calls are marked as sent to a
 * region once its issue has gone to at least one subscriber.
 */
import { schedule, topNFor } from "../../shared/config/schedule";
import type { SheetsClient } from "../../shared/sheets/client";
import type { Opportunity } from "../../shared/types/opportunity";
import type { SubscriberStore } from "../../shared/types/subscriber";
import { markSent, pickIssue, type Issue, type Region } from "../curate/pick";
import { fromCallRow, toCallRow } from "../ingest/calls-sheet";
import { unsubscribeUrl } from "../unsubscribe/handler";
import type { Mailer } from "./mailer";
import { renderIssueEmail } from "./template";

export const REGION_LABELS: Record<Region, string> = { seattle: "Seattle", vancouver: "Vancouver" };

export interface SendOptions {
  sendDate: string; // YYYY-MM-DD
  siteUrl: string;
  mailingAddress: string;
  now: () => string;
  dryRun?: boolean;
  /** Test send: email only this address, mark nothing as sent. */
  onlyTo?: string;
  /** Pause between emails, ms (SES rate limit). */
  pauseMs?: number;
}

export interface RegionReport {
  issue: Issue;
  recipients: number;
  sent: number;
  skipped: number;
  failed: { email: string; error: string }[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runWeeklySend(
  sheets: SheetsClient,
  store: SubscriberStore,
  mailer: Mailer,
  opts: SendOptions,
): Promise<RegionReport[]> {
  let inventory: Opportunity[] = (await sheets.getValues("Calls!A2:V")).filter((r) => r[0]).map(fromCallRow);
  const alreadySent = new Set(
    (await sheets.getValues("Sends!A2:C")).filter((r) => r[2] === "sent").map((r) => `${r[0]}|${r[1]}`),
  );
  const reports: RegionReport[] = [];

  for (const region of ["seattle", "vancouver"] as Region[]) {
    const issue = pickIssue(inventory, region, {
      sendDate: opts.sendDate,
      topN: topNFor(region),
      skipWindowDays: schedule.skipWindowDays,
    });
    const report: RegionReport = { issue, recipients: 0, sent: 0, skipped: 0, failed: [] };
    reports.push(report);
    if (issue.picks.length === 0) continue;

    const subs = opts.onlyTo
      ? [{ email: opts.onlyTo, unsubscribeToken: "test" }]
      : await store.listActive(region);
    report.recipients = subs.length;
    const log: string[][] = [];

    for (const sub of subs) {
      if (!opts.onlyTo && alreadySent.has(`${issue.id}|${sub.email}`)) {
        report.skipped++;
        continue;
      }
      const unsub = unsubscribeUrl(opts.siteUrl, sub.unsubscribeToken);
      const email = renderIssueEmail({
        issueId: issue.id,
        regionLabel: REGION_LABELS[region],
        regionPath: region,
        picks: issue.picks,
        siteUrl: opts.siteUrl,
        unsubscribeUrl: unsub,
        mailingAddress: opts.mailingAddress,
      });
      if (opts.dryRun) {
        report.sent++;
        continue;
      }
      try {
        await mailer.send({
          to: sub.email,
          ...email,
          headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        });
        report.sent++;
        log.push([issue.id, sub.email, "sent", opts.now(), ""]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        report.failed.push({ email: sub.email, error: msg });
        log.push([issue.id, sub.email, "failed", opts.now(), msg.slice(0, 300)]);
      }
      // Write the log in small batches so a crash loses little.
      if (log.length >= 25) await sheets.appendValues("Sends!A1", log.splice(0));
      if (opts.pauseMs) await sleep(opts.pauseMs);
    }
    if (log.length && !opts.dryRun) await sheets.appendValues("Sends!A1", log);

    const delivered = report.sent + report.skipped > 0;
    if (!opts.dryRun && !opts.onlyTo && delivered) {
      inventory = markSent(inventory, issue);
      await sheets.appendValues("Issues!A1", [
        [issue.id, region, opts.sendDate, String(issue.picks.length), String(report.sent + report.skipped), issue.picks.map((p) => p.id).join("; ")],
      ]);
    }
  }

  if (!opts.dryRun && !opts.onlyTo) await sheets.updateValues("Calls!A2", inventory.map(toCallRow));
  return reports;
}
