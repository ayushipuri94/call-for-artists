/**
 * Build the website as plain files for static hosting (GitHub Pages), until the Worker is live.
 *   pnpm build:static --from-json dump.json --out site --base /call-for-artists --site-url https://...
 * Or from the live Sheet: set SHEET_ID + GOOGLE_SERVICE_ACCOUNT and drop --from-json.
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FAVICON_SVG } from "../../shared/brand/icon";
import { PLACES, placeInfo, REGION_AREAS } from "../../shared/config/regions";
import { schedule } from "../../shared/config/schedule";
import { todayIn } from "../../shared/dates";
import { argValue, storageFromArgs } from "../../shared/storage/load";
import { WeeklyIngest } from "../ingest/weekly-ingest";
import { llmsTxt, placeMarkdown } from "./geo";
import { landingPage, messagePage, placePage, robots, sitemap, type SiteConfig } from "./pages";

const argv = process.argv;
const out = argValue(argv, "out", "site");
const cfg: SiteConfig = {
  siteUrl: argValue(argv, "site-url", "https://ayushipuri94.github.io/call-for-artists"),
  basePath: argValue(argv, "base", "/call-for-artists"),
  turnstileSiteKey: "",
  // --signups: the front door (apps/proxy) saves signups, so the form really submits.
  ...(argv.includes("--signups") ? {} : { staticNotice: "Thanks! Email signups open very soon. Bookmark this page for this week's calls in the meantime." }),
};

const today = todayIn(schedule.timezone);
const { storage, inMemory } = storageFromArgs(argv);
// From a dump, run Monday's ingest in memory first so the Calls list reflects the Inbox.
const calls = inMemory
  ? (await new WeeklyIngest(storage, REGION_AREAS).run({ today, now: new Date().toISOString(), dryRun: true })).calls
  : await storage.calls.all();

const write = (path: string, body: string) => {
  mkdirSync(join(out, path, ".."), { recursive: true });
  writeFileSync(join(out, path), body);
};
write("index.html", landingPage(cfg));
for (const p of PLACES) write(`${p}/index.html`, placePage(cfg, p, calls, today));
write("thanks/index.html", messagePage(cfg, "You're in!", `<p class="lede">Your first email arrives next Monday morning. In the meantime, here are this week's calls:</p><p>${PLACES.map((p) => `<a href="${cfg.basePath}/${p}">${placeInfo(p).label}</a>`).join(" · ")}</p>`));
write("404.html", messagePage(cfg, "Page not found", `<p><a href="${cfg.basePath}/">Go to Art Calls in your city!</a></p>`));
for (const p of PLACES) write(`${p}.md`, placeMarkdown(cfg, p, calls, today));
write("llms.txt", llmsTxt(cfg, calls, today));
write("sitemap.xml", sitemap(cfg, today));
write("robots.txt", robots(cfg));
write("favicon.svg", FAVICON_SVG);
write(".nojekyll", "");
mkdirSync(join(out, "assets"), { recursive: true });
for (const f of ["email-top.png", "email-bottom.png", "og.png", "ayushi.jpg"]) copyFileSync(new URL(`../../apps/worker/assets/${f}`, import.meta.url), join(out, "assets", f));
console.log(`Built ${out}/ with ${calls.length} calls across ${PLACES.join(", ")}`);
