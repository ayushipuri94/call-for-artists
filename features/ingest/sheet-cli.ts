/**
 * Preview (or run) Monday's ingest against the Sheet, then show each city's issue.
 *   SHEET_ID=... GOOGLE_SERVICE_ACCOUNT=key.json pnpm ingest:sheet --dry-run
 *   pnpm ingest:sheet --from-json dump.json
 * Drop --dry-run to actually move rows.
 */
import { REGION_AREAS, REGION_KEYS } from "../../shared/config/regions";
import { schedule, topNFor } from "../../shared/config/schedule";
import { todayIn } from "../../shared/dates";
import { storageFromArgs } from "../../shared/storage/load";
import { pickIssue } from "../curate/pick";
import { WeeklyIngest } from "./weekly-ingest";

const { storage, inMemory } = storageFromArgs(process.argv);
const dryRun = process.argv.includes("--dry-run") && !inMemory;
const today = todayIn(schedule.timezone);
const sum = await new WeeklyIngest(storage, REGION_AREAS).run({ today, now: new Date().toISOString(), dryRun });

console.log(`\n${dryRun ? "[dry run] " : ""}Inbox: ${sum.read} rows`);
console.log(`  ${sum.added} new calls, ${sum.updated} already known, ${sum.rejected} rejected, ${sum.expired} expired`);
for (const r of sum.result.rejected) console.log(`    row ${r.rowNumber}: ${r.reasons.join("; ")}`);
for (const w of sum.result.warnings.filter((w) => !w.message.includes("source list"))) console.log(`    row ${w.rowNumber}: ${w.message}`);

for (const region of REGION_KEYS) {
  const issue = pickIssue(sum.calls, region, { sendDate: today, topN: topNFor(region), skipWindowDays: schedule.skipWindowDays });
  console.log(`\n${issue.id}: ${issue.picks.length} picks, ${issue.leftover} left for later weeks`);
  issue.picks.forEach((p, i) => console.log(`  ${String(i + 1).padStart(2)}. ${p.deadline}  ${p.isFree ? "free" : p.entry_fee ? "fee " : "?   "}  ${p.title}  (${p.organization})`));
}
console.log("");
