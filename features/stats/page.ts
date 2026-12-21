/**
 * The private stats page: Business metrics and Service health, drawn on the server
 * (plain HTML and CSS bars, no scripts), inside the site's usual page shell.
 */
import { esc } from "../../shared/html";
import { layout, type SiteConfig } from "../archive/ui/layout";
import { pageTitle } from "../archive/ui/components";
import type { CloudflareHealth, CloudflareResult, CloudflareTraffic } from "./cloudflare";
import type { Bar, BusinessMetrics, HealthMetrics } from "./metrics";

export interface StatsView {
  business: BusinessMetrics;
  health: HealthMetrics;
  traffic: CloudflareResult<CloudflareTraffic> | null; // null: no Cloudflare token yet
  workers: CloudflareResult<CloudflareHealth> | null;
  now: Date;
  timezone: string;
}

const n = (x: number) => x.toLocaleString("en-US");
const pct = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`;

const STYLE = `<style>
.st h2{font-size:1.35rem;margin:28px 0 10px;padding-top:14px;border-top:2px dashed currentColor}
.st h3{font-size:1rem;margin:0 0 4px}
.st .sub{font-size:.85rem;opacity:.75;margin:0 0 10px}
.st .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:10px 0}
.st .tile,.st .card{border:2px solid currentColor;border-radius:12px;padding:12px;background:rgba(255,255,255,.55);min-width:0}
.st .tile .k{font-size:.8rem;opacity:.75;margin:0}
.st .tile .v{font-size:1.7rem;font-weight:700;margin:2px 0 0;font-variant-numeric:tabular-nums}
.st .tile .w{font-size:.75rem;opacity:.65;margin:0}
.st .row{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin:10px 0}
.st .bars{display:grid;gap:8px}
.st .bar .h{display:flex;justify-content:space-between;gap:8px;font-size:.85rem}
.st .bar .h span:last-child{opacity:.75;white-space:nowrap;font-variant-numeric:tabular-nums}
.st .track{height:12px;border-radius:6px;background:rgba(0,0,0,.08);overflow:hidden}
.st .fill{height:100%;border-radius:6px;background:#e4572e}
.st .cols{display:flex;align-items:flex-end;gap:2px;height:120px;border-bottom:1px solid rgba(0,0,0,.25)}
.st .cols div{flex:1;background:#e4572e;border-radius:3px 3px 0 0;min-height:1px}
.st .axis{display:flex;justify-content:space-between;font-size:.75rem;opacity:.65;margin-top:4px}
.st table{width:100%;border-collapse:collapse;font-size:.85rem}
.st th,.st td{text-align:left;padding:5px 6px;border-bottom:1px solid rgba(0,0,0,.15);vertical-align:top}
.st th{font-weight:600;opacity:.75}
.st td.num,.st th.num{text-align:right;font-variant-numeric:tabular-nums}
.st .wrap{overflow-x:auto}
.st .ok{color:#1f7a3a}.st .bad{color:#b3261e}
.st .empty{font-size:.85rem;opacity:.7;margin:6px 0}
.st .foot{font-size:.8rem;opacity:.7;margin-top:18px}
</style>`;

const tile = (label: string, value: string, when: string, cls = "") =>
  `<div class="tile"><p class="k">${esc(label)}</p><p class="v ${cls}">${esc(value)}</p><p class="w">${esc(when)}</p></div>`;

const card = (title: string, sub: string, body: string) => `<div class="card"><h3>${esc(title)}</h3><p class="sub">${esc(sub)}</p>${body}</div>`;

function bars(rows: Bar[], empty = "Nothing yet."): string {
  if (!rows.length || rows.every((r) => r.value === 0)) return `<p class="empty">${esc(empty)}</p>`;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  return `<div class="bars">${rows
    .map(
      (r) =>
        `<div class="bar" title="${esc(`${r.label}: ${n(r.value)}${r.note ? `, ${r.note}` : ""}`)}"><div class="h"><span>${esc(r.label)}</span><span>${n(r.value)} (${pct(r.value / total, 0)})</span></div><div class="track"><div class="fill" style="width:${((r.value / max) * 100).toFixed(1)}%"></div></div></div>`,
    )
    .join("")}</div>`;
}

function columns(rows: { label: string; value: number }[], unit: string): string {
  if (!rows.length || rows.every((r) => r.value === 0)) return `<p class="empty">Nothing yet.</p>`;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return `<div class="cols">${rows
    .map((r) => `<div title="${esc(`${fmt(r.label)}: ${n(r.value)} ${unit}`)}" style="height:${((r.value / max) * 100).toFixed(1)}%"></div>`)
    .join("")}</div><div class="axis"><span>${esc(fmt(rows[0]!.label))}</span><span>${esc(fmt(rows[rows.length - 1]!.label))}</span></div>`;
}

function table(head: string[], rows: string[][], numeric: number[], empty: string): string {
  if (!rows.length) return `<p class="empty">${esc(empty)}</p>`;
  const cell = (tag: string, i: number, v: string) => `<${tag}${numeric.includes(i) ? ' class="num"' : ""}>${v}</${tag}>`;
  return `<div class="wrap"><table><thead><tr>${head.map((h, i) => cell("th", i, esc(h))).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((v, i) => cell("td", i, v)).join("")}</tr>`)
    .join("")}</tbody></table></div>`;
}

const NO_TOKEN = `<p class="empty">Cloudflare's own numbers aren't connected yet. Add a Cloudflare API token with "Account Analytics: Read" as the GitHub secret CF_ANALYTICS_TOKEN.</p>`;
const cfError = (e: string) => `<p class="empty bad">Couldn't read Cloudflare: ${esc(e)}</p>`;

export function statsPage(cfg: SiteConfig, v: StatsView): string {
  const b = v.business;
  const when = (iso?: string) =>
    iso ? new Date(iso).toLocaleString("en-US", { timeZone: v.timezone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  const runTile = (label: string, r: HealthMetrics["lastIngest"]) =>
    tile(label, r ? (r.result === "ok" ? "OK" : "Failed") : "No runs yet", r ? when(r.at) : "First run Monday", r ? (r.result === "ok" ? "ok" : "bad") : "");

  const t = v.traffic;
  const trafficTiles = t?.ok
    ? tile("Page views", n(t.data.pageViews7d), "Last 7 days (Cloudflare)") + tile("Visits", n(t.data.visits7d), "Last 7 days (Cloudflare)") + tile("Page views", n(t.data.pageViews30d), "Last 30 days (Cloudflare)")
    : "";
  const trafficCards = !t
    ? NO_TOKEN
    : !t.ok
      ? cfError(t.error)
      : `<div class="row">${card("Page views per day", "Every page load, last 30 days, from Cloudflare.", columns(t.data.daily.map((d) => ({ label: d.date, value: d.pageViews })), "page views"))}${card(
          "Page views by country",
          "Last 30 days, from Cloudflare.",
          bars(t.data.countries),
        )}</div><div class="row">${card("Referring sites", "Last 30 days, from Cloudflare.", bars(t.data.referrers))}${card("Top pages", "Last 30 days, from Cloudflare.", bars(t.data.paths))}</div>`;

  const w = v.workers;
  const workerBody = !w
    ? NO_TOKEN
    : !w.ok
      ? cfError(w.error)
      : `<div class="row">${card(
          "Requests and errors",
          "Last 7 days, per Worker, from Cloudflare.",
          table(
            ["Worker", "Requests", "Errors", "Error rate", "CPU (median / p99)"],
            w.data.workers.map((x) => [
              esc(x.script),
              n(x.requests),
              `<span class="${x.errors ? "bad" : "ok"}">${n(x.errors)}</span>`,
              x.requests ? pct(x.errors / x.requests, 2) : "—",
              `${x.cpuP50.toFixed(1)} / ${x.cpuP99.toFixed(1)} ms`,
            ]),
            [1, 2, 3, 4],
            "No requests in the last 7 days.",
          ),
        )}${card("Errors per day", "Last 7 days, all Workers.", columns(w.data.daily.map((d) => ({ label: d.date, value: d.errors })), "errors"))}</div>`;

  const body = `<div class="st">
${pageTitle("Art Calls stats")}
<p class="sub">Private: only you can open this page. Updated ${esc(when(v.now.toISOString()))}. Reload for fresh numbers.</p>

<h2>Business metrics</h2>
<div class="tiles">
${tile("Active subscribers", n(b.active), "All time")}
${tile("New subscribers", n(b.new7d), "Last 7 days")}
${tile("People who visited", n(b.visits7d), "Last 7 days")}
${tile("Visits that subscribed", pct(b.signupRate7d), "Last 7 days")}
${tile("Open calls listed", n(b.openCalls), "Right now")}
${trafficTiles}
</div>
<div class="row">
${card("Signup funnel", "People (one per browser tab) who reached each step, all time. Last 7 days in brackets.", bars(b.funnel.map((f) => ({ label: `${f.label} (${n(f.last7d)})`, value: f.value }))))}
${card("Subscribers by city", `Active subscribers. ${n(b.unsubscribed)} unsubscribed.`, bars(b.byCity, "No subscribers yet."))}
</div>
<div class="row">
${card("Where people come from", '"Direct or hidden" is typed links, bookmarks, and apps that hide it (often Instagram and Claude).', bars(b.channels, "No visits tracked yet."))}
${card("People by country", "From each visit, since Dec 21, 2026.", bars(b.countries, "No visits tracked yet."))}
</div>
${card("Every source", "Each site or tag that sent people, all time. A link ending in ?utm_source=instagram shows as instagram.", table(["Source", "Kind", "People", "Subscribed"], b.sources.map((s) => [esc(s.source), esc(s.channel), n(s.visits), n(s.signups)]), [2, 3], "No visits tracked yet."))}
<div class="row">
${card("People per day", "Last 30 days, counted by the site (bots don't count).", columns(b.dailyVisits, "people"))}
${card("Newsletter", "All time. The first send is Monday, Dec 28, 2026.", `<div class="tiles">${tile("Emails sent", n(b.emailsSent), "")}${tile("Clicks on calls", n(b.emailClicks), "")}${tile("Clicks per email", b.emailsSent ? (b.emailClicks / b.emailsSent).toFixed(2) : "—", "")}</div>`)}
</div>
${trafficCards}

<h2>Service health</h2>
<div class="tiles">
${runTile("Monday calls update", v.health.lastIngest)}
${runTile("Newsletter send", v.health.lastSend)}
${tile("Failed runs", n(v.health.failures30d), "Last 30 days", v.health.failures30d ? "bad" : "ok")}
${tile("Emails that failed", n(b.emailFailures), "All time", b.emailFailures ? "bad" : "ok")}
</div>
${workerBody}
${card(
  "Recent runs",
  "The last 10 automatic jobs: calls update (Mon 6 am) and newsletter send (Mon 9 am). Each failure also emails you.",
  table(
    ["When", "Job", "Result", "Details"],
    v.health.recentRuns.map((r) => [esc(when(r.at)), esc(r.job), `<span class="${r.result === "ok" ? "ok" : "bad"}">${r.result === "ok" ? "OK" : "Failed"}</span>`, esc(r.summary)]),
    [],
    "No automatic runs yet. The first is Monday, Dec 28 at 6 am.",
  ),
)}
<p class="foot">"People" is counted by the site itself, one per browser tab, which is what ties a visit to a signup. Cloudflare's page views count every page load, including repeat views, so they run higher.</p>
</div>`;

  return layout(cfg, { title: "Art Calls stats", description: "Private stats", path: "/stats", noindex: true, width: "wide", head: STYLE, body });
}
