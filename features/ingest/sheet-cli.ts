/**
 * Run the Monday ingest against the real Google Sheet, then preview each region's issue.
 *   SHEET_ID=... GOOGLE_SERVICE_ACCOUNT=path/to/key.json pnpm ingest:sheet --dry-run
 * Drop --dry-run to actually move rows. Or replay saved tab dumps with no credentials:
 *   pnpm ingest:sheet --from-json dump.json   (dump = { "Inbox": [[...]], "Calls": [[...]], "Sources": [[...]] })
 */
import { readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import { topNFor, schedule } from "../../shared/config/schedule";
import { GoogleSheetsClient, type SheetsClient } from "../../shared/sheets/client";
import { FakeSheets } from "../../shared/sheets/fake";
import { pickIssue, type Region } from "../curate/pick";
import { fromCallRow } from "./calls-sheet";
import { runWeeklyIngest } from "./run";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const fromJson = args[args.indexOf("--from-json") + 1];

let sheets: SheetsClient;
if (args.includes("--from-json") && fromJson) {
  sheets = new FakeSheets(JSON.parse(readFileSync(fromJson, "utf8")));
} else {
  const id = process.env.SHEET_ID;
  const keyPath = process.env.GOOGLE_SERVICE_ACCOUNT;
  if (!id || !keyPath) {
    console.error("Set SHEET_ID and GOOGLE_SERVICE_ACCOUNT (path to the service account JSON key).");
    process.exit(1);
  }
  sheets = new GoogleSheetsClient(id, JSON.parse(readFileSync(keyPath, "utf8")));
}

const regions = parseYaml(readFileSync(new URL("../../shared/config/regions.yaml", import.meta.url), "utf8")) as Record<
  string,
  { areas: string[] }
>;
const today = new Intl.DateTimeFormat("en-CA", { timeZone: schedule.timezone }).format(new Date());

const sum = await runWeeklyIngest(sheets, {
  today,
  now: new Date().toISOString(),
  regionAreas: Object.fromEntries(Object.entries(regions).map(([k, v]) => [k, v.areas])),
  dryRun,
});

console.log(`\n${dryRun ? "[dry run] " : ""}Inbox: ${sum.read} rows`);
console.log(`  ${sum.added} new calls, ${sum.updated} already known, ${sum.rejected} rejected, ${sum.expired} expired`);
for (const r of sum.result.rejected) console.log(`    row ${r.rowNumber}: ${r.reasons.join("; ")}`);
for (const w of sum.result.warnings.filter((w) => !w.message.includes("source list"))) console.log(`    row ${w.rowNumber}: ${w.message}`);

const inventory = dryRun
  ? [...sum.result.inserts, ...sum.result.updates]
  : (await sheets.getValues("Calls!A2:V")).filter((r) => r[0]).map(fromCallRow);

for (const region of ["seattle", "vancouver"] as Region[]) {
  const issue = pickIssue(inventory, region, { sendDate: today, topN: topNFor(region), skipWindowDays: schedule.skipWindowDays });
  console.log(`\n${issue.id}: ${issue.picks.length} picks, ${issue.leftover} left for later weeks`);
  issue.picks.forEach((p, i) =>
    console.log(`  ${String(i + 1).padStart(2)}. ${p.deadline}  ${p.isFree ? "free" : p.entry_fee ? "fee " : "?   "}  ${p.title}  (${p.organization})`),
  );
}
console.log("");
