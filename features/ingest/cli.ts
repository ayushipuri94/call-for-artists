/**
 * Try Muse's output locally, no cloud needed.
 *   1. In Google Sheets: File > Download > CSV, with the Inbox tab open.
 *   2. pnpm ingest:local path/to/Inbox.csv
 * Writes out/accepted.json and out/rejected.csv, and prints a summary.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";
import { parse as parseYaml } from "yaml";
import { ingest } from "./ingest";

const file = process.argv[2];
if (!file) {
  console.error("Usage: pnpm ingest:local <Inbox.csv>");
  process.exit(1);
}

const rows = parse(readFileSync(file, "utf8"), { columns: true, skip_empty_lines: true, bom: true }) as Record<
  string,
  string
>[];
const sources = parseYaml(readFileSync(new URL("../collect/sources.yaml", import.meta.url), "utf8")) as Record<
  string,
  { url: string }[]
>;
const knownHosts = Object.values(sources)
  .flat()
  .map((s) => new URL(s.url).hostname);

const regions = parseYaml(readFileSync(new URL("../../shared/config/regions.yaml", import.meta.url), "utf8")) as Record<
  string,
  { areas: string[] }
>;
const regionAreas = Object.fromEntries(Object.entries(regions).map(([k, v]) => [k, v.areas]));

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
const result = await ingest(rows, { today, knownHosts, existing: [], regionAreas, now: new Date().toISOString() });

mkdirSync("out", { recursive: true });
writeFileSync("out/accepted.json", JSON.stringify(result.inserts, null, 2));
writeFileSync(
  "out/rejected.csv",
  stringify(
    result.rejected.map((r) => ({ row: r.rowNumber, reasons: r.reasons.join("; "), ...r.row })),
    { header: true },
  ),
);

console.log(`\n${rows.length} rows read`);
console.log(`  ${result.inserts.length} accepted (${result.inserts.filter((o) => o.isFree).length} free to enter)`);
console.log(`  ${result.rejected.length} rejected`);
for (const r of result.rejected) console.log(`    row ${r.rowNumber}: ${r.reasons.join("; ")}`);
console.log(`  ${result.warnings.length} warnings`);
const hostWarnings = result.warnings.filter((w) => w.message.includes("not on the source list"));
for (const w of result.warnings.filter((w) => !hostWarnings.includes(w))) console.log(`    row ${w.rowNumber}: ${w.message}`);
if (hostWarnings.length) console.log(`    ${hostWarnings.length} calls link to sites not on the source list (normal: Muse follows links)`);
console.log("\nSee out/accepted.json and out/rejected.csv\n");
