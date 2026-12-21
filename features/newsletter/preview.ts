/**
 * Render this week's email and region page to files, without sending anything.
 *   pnpm preview --from-json dump.json      (tab dumps, no credentials)
 * Writes out/email-<region>.html and out/page-<region>.html.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { REGION_AREAS } from "../../shared/config/regions";
import { schedule, topNFor } from "../../shared/config/schedule";
import { FakeSheets } from "../../shared/sheets/fake";
import { regionPage } from "../archive/pages";
import { pickIssue, type Region } from "../curate/pick";
import { fromCallRow } from "../ingest/calls-sheet";
import { runWeeklyIngest } from "../ingest/run";
import { REGION_LABELS } from "./send";
import { renderIssueEmail } from "./template";

const file = process.argv[process.argv.indexOf("--from-json") + 1]!;
const sheets = new FakeSheets(JSON.parse(readFileSync(file, "utf8")));
const today = new Intl.DateTimeFormat("en-CA", { timeZone: schedule.timezone }).format(new Date());
await runWeeklyIngest(sheets, { today, now: new Date().toISOString(), regionAreas: REGION_AREAS });
const calls = (await sheets.getValues("Calls!A2:V")).filter((r) => r[0]).map(fromCallRow);
const siteUrl = "https://ayushidrawsablank.com/calls-for-artists";
mkdirSync("out", { recursive: true });
for (const region of ["seattle", "vancouver"] as Region[]) {
  const issue = pickIssue(calls, region, { sendDate: today, topN: topNFor(region), skipWindowDays: schedule.skipWindowDays });
  const email = renderIssueEmail({
    issueId: issue.id, regionLabel: REGION_LABELS[region], regionPath: region, picks: issue.picks, siteUrl,
    unsubscribeUrl: `${siteUrl}/unsubscribe?token=preview`, mailingAddress: "PO Box 0000, Seattle, WA 98101",
    assetsUrl: process.env.PREVIEW_ASSETS ?? new URL("../../apps/worker/assets", import.meta.url).href,
  });
  writeFileSync(`out/email-${region}.html`, email.html);
  writeFileSync(`out/page-${region}.html`, regionPage({ siteUrl, basePath: "/calls-for-artists", turnstileSiteKey: "preview" }, region, calls, today));
  console.log(`${region}: "${email.subject}" -> out/email-${region}.html`);
}
