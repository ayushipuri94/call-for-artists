/**
 * Build the website as plain files for static hosting (GitHub Pages), until the Worker is live.
 *   pnpm build:static --from-json dump.json --out site --base /call-for-artists \
 *     --site-url https://ayushipuri94.github.io/call-for-artists
 * Or from the live Sheet: set SHEET_ID + GOOGLE_SERVICE_ACCOUNT and drop --from-json.
 * Writes index.html, seattle/index.html, vancouver/index.html, 404.html, sitemap.xml and the email assets.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { REGION_AREAS } from "../../shared/config/regions";
import { schedule } from "../../shared/config/schedule";
import { GoogleSheetsClient, type SheetsClient } from "../../shared/sheets/client";
import { FakeSheets } from "../../shared/sheets/fake";
import type { Region } from "../curate/pick";
import { fromCallRow } from "../ingest/calls-sheet";
import { runWeeklyIngest } from "../ingest/run";
import { closingSoon, landingPage, messagePage, regionPage, sitemap, type SiteConfig } from "./pages";

const arg = (name: string, fallback = "") => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const out = arg("out", "site");
const cfg: SiteConfig = {
  siteUrl: arg("site-url", "https://ayushipuri94.github.io/call-for-artists"),
  basePath: arg("base", "/call-for-artists"),
  turnstileSiteKey: "",
  staticNotice: "Thanks! Email signups open very soon. Bookmark this page for this week's calls in the meantime.",
};

let sheets: SheetsClient;
const json = arg("from-json");
if (json) {
  // A dump of the tabs: run Monday's ingest on it in memory to get the Calls list.
  sheets = new FakeSheets(JSON.parse(readFileSync(json, "utf8")));
  await runWeeklyIngest(sheets, { today: todayPacific(), now: new Date().toISOString(), regionAreas: REGION_AREAS });
} else {
  sheets = new GoogleSheetsClient(process.env.SHEET_ID!, JSON.parse(readFileSync(process.env.GOOGLE_SERVICE_ACCOUNT!, "utf8")));
}

function todayPacific() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: schedule.timezone }).format(new Date());
}

const today = todayPacific();
const calls = (await sheets.getValues("Calls!A2:V")).filter((r) => r[0]).map(fromCallRow);
const count = (r: Region) => calls.filter((c) => c.status === "open" && c.deadline >= today && (c.region === r || c.region === "remote")).length;

const write = (path: string, body: string) => {
  mkdirSync(join(out, path, ".."), { recursive: true });
  writeFileSync(join(out, path), body);
};
write("index.html", landingPage(cfg, { seattle: count("seattle"), vancouver: count("vancouver") }, undefined, closingSoon(calls, today)));
for (const r of ["seattle", "vancouver"] as Region[]) write(`${r}/index.html`, regionPage(cfg, r, calls, today));
write("404.html", messagePage(cfg, "Page not found", `<p><a href="${cfg.basePath}/">Go to Art Calls in your city!</a></p>`));
write("sitemap.xml", sitemap(cfg, today));
write(".nojekyll", "");
mkdirSync(join(out, "assets"), { recursive: true });
for (const f of ["email-top.png", "email-bottom.png"]) copyFileSync(new URL(`../../apps/worker/assets/${f}`, import.meta.url), join(out, "assets", f));
console.log(`Built ${out}/ with ${calls.length} calls (Seattle ${count("seattle")} open, Vancouver ${count("vancouver")} open)`);
