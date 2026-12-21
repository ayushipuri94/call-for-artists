/**
 * Render this week's email for each city to files, without sending anything.
 *   pnpm preview --from-json dump.json   ->  out/email-<city>.html
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { REGION_AREAS, REGION_KEYS } from "../../shared/config/regions";
import { schedule, topNFor } from "../../shared/config/schedule";
import { todayIn } from "../../shared/dates";
import { storageFromArgs } from "../../shared/storage/load";
import { pickIssue } from "../curate/pick";
import { WeeklyIngest } from "../ingest/weekly-ingest";
import { renderIssueEmail } from "./template";

const { storage } = storageFromArgs(process.argv);
const today = todayIn(schedule.timezone);
const { calls } = await new WeeklyIngest(storage, REGION_AREAS).run({ today, now: new Date().toISOString(), dryRun: true });
const siteUrl = "https://ayushidrawsablank.com/calls-for-artists";
mkdirSync("out", { recursive: true });
for (const region of REGION_KEYS) {
  const issue = pickIssue(calls, region, { sendDate: today, topN: topNFor(region), skipWindowDays: schedule.skipWindowDays });
  const email = renderIssueEmail({
    issueId: issue.id, region, picks: issue.picks, siteUrl,
    unsubscribeUrl: `${siteUrl}/unsubscribe?token=preview`, mailingAddress: "PO Box 0000, Seattle, WA 98101",
    assetsUrl: process.env.PREVIEW_ASSETS ?? new URL("../../apps/worker/assets", import.meta.url).href,
  });
  writeFileSync(`out/email-${region}.html`, email.html);
  console.log(`${region}: "${email.subject}" -> out/email-${region}.html`);
}
