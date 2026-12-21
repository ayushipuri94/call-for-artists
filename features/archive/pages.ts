/** Server-rendered pages: fast, no JavaScript needed, easy for search engines to read. */
import type { Opportunity } from "../../shared/types/opportunity";
import type { Region } from "../curate/pick";
import { prettyDate } from "../newsletter/template";
import { CONSENT_TEXT } from "../signup/handler";

export interface SiteConfig {
  siteUrl: string; // "https://ayushidrawsablank.com/calls-for-artists"
  basePath: string; // "/calls-for-artists"
  turnstileSiteKey: string;
  analyticsToken?: string; // Cloudflare Web Analytics
}

export const REGION_META: Record<Region, { label: string; long: string }> = {
  seattle: { label: "Seattle", long: "Seattle, Bellevue, Tacoma and the greater Seattle area" },
  vancouver: { label: "Vancouver", long: "Vancouver, Burnaby, Richmond, Surrey and Metro Vancouver" },
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CSS = `
*{box-sizing:border-box}body{margin:0;background:#f6f1e9;color:#1f1d1a;font:17px/1.55 Georgia,'Times New Roman',serif}
a{color:#b5543c}main{max-width:720px;margin:0 auto;padding:28px 18px 60px}
.brand{font:13px Arial,sans-serif;color:#7a7168;text-decoration:none}h1{font-size:34px;line-height:1.15;margin:6px 0 10px}
h2{font-size:22px;margin:34px 0 12px}.lede{font-size:18px;color:#3a3631}
.card{background:#fff;border:1px solid #e8e1d6;border-radius:12px;padding:16px 18px;margin:0 0 14px}
.when{font:bold 12px Arial,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#b5543c}
.card h3{margin:4px 0 2px;font-size:19px;line-height:1.3}.card h3 a{color:#1f1d1a;text-decoration:none}
.where{font:13px Arial,sans-serif;color:#7a7168}.meta{font:13px Arial,sans-serif;color:#5d7a52;margin-top:8px}
form.signup{background:#fff;border:1px solid #e8e1d6;border-radius:12px;padding:18px;margin:22px 0}
label{display:block;font:14px Arial,sans-serif;margin:10px 0 4px}input[type=email],select{width:100%;padding:11px;font-size:16px;border:1px solid #cfc6b8;border-radius:8px;background:#fff}
.consent{display:flex;gap:8px;align-items:flex-start;font:14px/1.4 Arial,sans-serif;margin:14px 0}
button{background:#1f1d1a;color:#fff;border:0;border-radius:999px;padding:12px 22px;font-size:16px;cursor:pointer}
.error{background:#fbe9e4;border-radius:8px;padding:10px 12px;font:14px Arial,sans-serif}
.regions a{display:inline-block;margin:0 10px 10px 0;padding:10px 16px;background:#fff;border:1px solid #e8e1d6;border-radius:999px;text-decoration:none;color:#1f1d1a}
footer{font:12px Arial,sans-serif;color:#8a8178;margin-top:40px}`;

export function layout(cfg: SiteConfig, p: { title: string; description: string; path: string; body: string; noindex?: boolean; head?: string }): string {
  const url = `${cfg.siteUrl}${p.path}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title><meta name="description" content="${esc(p.description)}"><link rel="canonical" href="${esc(url)}">
${p.noindex ? '<meta name="robots" content="noindex">' : ""}
<meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="website">
<style>${CSS}</style>${p.head ?? ""}</head><body><main>
<a class="brand" href="${cfg.basePath}/">Ayushi Draws a Blank · Art Calls in your city!</a>
${p.body}
<footer>Calls are gathered weekly from public listings. Always check details and deadlines on the organizer's page before applying.</footer>
</main>${cfg.analyticsToken ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(cfg.analyticsToken)}"}'></script>` : ""}</body></html>`;
}

const ERRORS: Record<string, string> = {
  "invalid-email": "That email address doesn't look right.",
  "invalid-region": "Please pick your city.",
  "no-consent": "Please tick the box so we can email you.",
  "bot-check-failed": "The \"are you human\" check didn't go through. Please try again.",
};

export function signupForm(cfg: SiteConfig, preset?: Region): string {
  return `<form class="signup" method="post" action="${cfg.basePath}/api/subscribe">
<label for="email">Your email</label><input id="email" name="email" type="email" required autocomplete="email">
<label for="region">Your city</label><select id="region" name="region" required>
${(Object.keys(REGION_META) as Region[]).map((r) => `<option value="${r}"${r === preset ? " selected" : ""}>${REGION_META[r].label}</option>`).join("")}
</select>
<div class="consent"><input id="consent" name="consent" type="checkbox" value="yes" required><label for="consent" style="margin:0">${esc(CONSENT_TEXT)}</label></div>
<div class="cf-turnstile" data-sitekey="${esc(cfg.turnstileSiteKey)}"></div>
<p><button type="submit">Send me the weekly calls</button></p></form>`;
}

const TURNSTILE = '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>';

export function landingPage(cfg: SiteConfig, counts: Record<Region, number>, error?: string): string {
  return layout(cfg, {
    title: "Art Calls in your city! Weekly open calls for artists in Seattle and Vancouver",
    description: "A free weekly email of open calls for artists: exhibitions, grants, residencies, public art and juried shows in Seattle and Vancouver.",
    path: "/",
    head: TURNSTILE,
    body: `<h1>Art Calls in your city!</h1>
<p class="lede">Every Monday, the best open calls for visual artists near you: exhibitions, grants, residencies, public art and juried shows. Free-to-enter calls first. One short email, no noise.</p>
${error && ERRORS[error] ? `<p class="error">${esc(ERRORS[error]!)}</p>` : ""}
${signupForm(cfg)}
<h2>Browse open calls now</h2>
<p class="regions">${(Object.keys(REGION_META) as Region[]).map((r) => `<a href="${cfg.basePath}/${r}">${REGION_META[r].label} · ${counts[r]} open</a>`).join("")}</p>`,
  });
}

function card(o: Opportunity): string {
  const where = [o.organization, o.city ?? (o.region === "remote" ? "Remote / online" : "")].filter(Boolean).join(" · ");
  const meta = [o.isFree ? "Free to enter" : o.entry_fee ? `Entry fee: ${o.entry_fee}` : "", o.compensation ?? ""].filter(Boolean).join(" · ");
  return `<article class="card"><div class="when">Deadline ${esc(prettyDate(o.deadline))}</div>
<h3><a href="${esc(o.url)}" rel="nofollow noopener">${esc(o.title)}</a></h3><div class="where">${esc(where)}</div>
<p style="margin:8px 0 0">${esc(o.summary)}</p>${meta ? `<div class="meta">${esc(meta)}</div>` : ""}</article>`;
}

/** Open calls for a region (plus remote), soonest deadline first. The evergreen SEO page. */
export function regionPage(cfg: SiteConfig, region: Region, calls: Opportunity[], today: string): string {
  const meta = REGION_META[region];
  const open = calls
    .filter((c) => c.status === "open" && c.deadline >= today && (c.region === region || c.region === "remote"))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const local = open.filter((c) => c.region === region);
  const remote = open.filter((c) => c.region === "remote");
  return layout(cfg, {
    title: `Open calls for artists in ${meta.label} (${open.length} open now)`,
    description: `${open.length} open calls for visual artists in ${meta.long}, plus remote calls. Exhibitions, grants, residencies and public art, updated every week.`,
    path: `/${region}`,
    head: TURNSTILE,
    body: `<h1>Open calls for artists in ${esc(meta.label)}</h1>
<p class="lede">${local.length} calls in ${esc(meta.long)}, and ${remote.length} you can apply to from anywhere. Updated every Monday.</p>
${local.map(card).join("") || "<p>No open local calls right now. Check back Monday.</p>"}
${remote.length ? `<h2>Remote and online calls</h2>${remote.map(card).join("")}` : ""}
<h2>Get these in your inbox every Monday</h2>${signupForm(cfg, region)}`,
  });
}

export function messagePage(cfg: SiteConfig, title: string, html: string): string {
  return layout(cfg, { title, description: title, path: "/", noindex: true, body: `<h1>${esc(title)}</h1>${html}` });
}

export function unsubscribeConfirmPage(cfg: SiteConfig, token: string): string {
  return messagePage(
    cfg,
    "Unsubscribe?",
    `<p class="lede">You'll stop getting the weekly art calls email.</p>
<form method="post"><input type="hidden" name="token" value="${esc(token)}"><button type="submit">Yes, unsubscribe me</button></form>`,
  );
}

export function sitemap(cfg: SiteConfig, today: string): string {
  const urls = ["/", "/seattle", "/vancouver"];
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
    .map((u) => `<url><loc>${cfg.siteUrl}${u}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq></url>`)
    .join("")}</urlset>`;
}

export function robots(cfg: SiteConfig): string {
  return `User-agent: *\nDisallow: ${cfg.basePath}/go/\nDisallow: ${cfg.basePath}/unsubscribe\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`;
}
