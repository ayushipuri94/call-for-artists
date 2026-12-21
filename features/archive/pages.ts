/**
 * Website pages, server-rendered: fast, no JavaScript needed, easy for search engines to read.
 * Every page shares one layout: a white panel floating over the doodle background.
 * Look and feel come from shared/brand (theme + doodles).
 */
import { doodleBackground, UNDERLINE } from "../../shared/brand/doodles";
import { accent, theme } from "../../shared/brand/theme";
import type { Opportunity } from "../../shared/types/opportunity";
import type { Region } from "../curate/pick";
import { prettyDate } from "../newsletter/template";
import { CONSENT_TEXT } from "../signup/handler";

export interface SiteConfig {
  siteUrl: string; // "https://ayushidrawsablank.com/calls-for-artists"
  basePath: string; // "/calls-for-artists"
  turnstileSiteKey: string;
  analyticsToken?: string; // Cloudflare Web Analytics
  /** Static hosting (e.g. GitHub Pages) before the Worker is live: no bot check, signup shows a notice. */
  staticNotice?: string;
}

export const REGION_META: Record<Region, { label: string; long: string }> = {
  seattle: { label: "Seattle", long: "Seattle, Bellevue, Tacoma and the greater Seattle area" },
  vancouver: { label: "Vancouver", long: "Vancouver, Burnaby, Richmond, Surrey and Metro Vancouver" },
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const { colors: c, fonts: f } = theme;

/**
 * Home and message pages stay narrow so the doodles show all around; city pages are wider for
 * the list. Switching tabs morphs the panel smoothly (cross-page view transitions) instead of jumping.
 */
const WIDTH = { form: "min(860px, 86vw)", narrow: "460px", list: "min(860px, 86vw)" } as const;

const CSS = `
:root{color-scheme:light}
@view-transition{navigation:auto}
.panel{view-transition-name:panel}nav.tabs{view-transition-name:tabs}h1{view-transition-name:title}
::view-transition-group(*){animation-duration:.35s;animation-timing-function:cubic-bezier(.2,.8,.2,1)}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:${c.paper};color:${c.ink};font:17px/1.55 ${f.body};overflow-x:clip;min-height:100vh}
a{color:${c.ink}}
.doodles{position:fixed;inset:0;z-index:0;pointer-events:none}
.doodles svg{position:absolute;width:var(--s);height:var(--s);transform:rotate(var(--r));overflow:visible}
.doodles svg:nth-child(3n){animation:bob 6s ease-in-out infinite}
@keyframes bob{50%{transform:rotate(var(--r)) translateY(-4px)}}
main{position:relative;z-index:1;margin:64px auto;padding:0 18px}
.panel{background:${c.panel};border:2px solid ${c.ink};border-radius:22px;padding:30px 28px 26px;box-shadow:6px 6px 0 ${c.ink}}
.brand{font-size:14px;color:${c.soft};margin:0;text-decoration:none;display:inline-block}
/* File-folder tabs sitting on top of the panel; the current one joins the panel. */
nav.tabs{display:flex;gap:6px;padding-left:22px;position:relative;z-index:2}
nav.tabs a{font:700 15px ${f.body};text-decoration:none;border:2px solid ${c.ink};border-bottom:0;border-radius:14px 14px 0 0;padding:9px 18px 8px;margin-bottom:-2px;min-height:42px;display:inline-flex;align-items:center;transition:transform .15s}
nav.tabs a:hover{transform:translateY(-3px)}
nav.tabs a[aria-current=page]{background:#fff;padding-bottom:10px;transform:none}
.trust{font-size:13px;color:${c.soft};margin:14px 0 0;line-height:1.5}
.ig{display:inline-flex;align-items:center;gap:6px;font-weight:700;text-decoration:none;font-size:14px}
.ig svg{width:18px;height:18px}
.split{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:34px}
.soon h2{margin-top:6px}.mini{border:2px solid ${c.ink};border-radius:12px;padding:10px 12px;margin:0 0 12px;background:#fff}
.mini a{font-weight:700;text-decoration:none;font-size:15px;line-height:1.3;display:block}.mini a:hover{text-decoration:underline}
.mini div{font-size:12px;color:${c.soft};margin-top:2px}
@media (max-width:760px){.split{grid-template-columns:1fr;gap:6px}nav.tabs{padding-left:10px}nav.tabs a{padding:8px 13px 7px;font-size:14px}}
.back{display:inline-block;font-size:15px;font-weight:700;text-decoration:none;margin:18px 0 0}
.back:hover{text-decoration:underline}
h1{font:700 52px/1 ${f.hand};margin:2px 0 4px}
.under{display:block;width:210px;height:16px;margin:0 0 14px}
h2{font:700 32px/1.1 ${f.hand};margin:30px 0 12px}
.lede{font-size:17px;margin:0 0 20px}
label{display:block;font-weight:600;font-size:15px;margin:14px 0 6px}
input[type=email],select{width:100%;font:16px ${f.body};padding:12px 14px;border:2px solid ${c.ink};border-radius:12px;background:#fff;color:${c.ink}}
input:focus,select:focus,button:focus-visible,a:focus-visible{outline:3px solid ${c.sky};outline-offset:2px}
.consent{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.45;margin:16px 0 20px}
.consent input{width:20px;height:20px;margin-top:1px;accent-color:${c.ink};flex:none}
.consent label{margin:0;font-weight:400}
button{font:700 17px ${f.body};background:${c.ink};color:#fff;border:0;border-radius:999px;padding:14px 26px;cursor:pointer;box-shadow:4px 4px 0 ${c.coral};min-height:48px}
button:active{transform:translate(2px,2px);box-shadow:2px 2px 0 ${c.coral}}
.msg{font-size:14px;background:#fff1ec;border-radius:10px;padding:10px 12px;margin:0 0 16px}
.chips{display:flex;flex-wrap:wrap;gap:12px}
.chips a{display:inline-flex;align-items:center;gap:10px;text-decoration:none;font-weight:700;border:2px solid ${c.ink};border-radius:999px;padding:10px 18px;background:#fff;min-height:48px}
.chips a span{font-weight:400;color:${c.soft}}
.cards{display:flex;flex-direction:column;gap:18px;margin:0 0 8px}
.card{border:2px solid ${c.ink};border-radius:14px;padding:16px 20px;margin:0;background:#fff;display:grid;grid-template-columns:minmax(0,1fr) 210px;gap:4px 28px}
.card .side{border-left:2px dashed #e4ddd2;padding-left:20px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.card .side .meta{margin:0}
@media (max-width:720px){.card{grid-template-columns:1fr}.card .side{border:0;border-top:2px dashed #e4ddd2;padding:10px 0 0;margin-top:8px}}
form{max-width:460px}
.label{font-weight:600;font-size:15px;margin:14px 0 6px}
.cities{display:flex;flex-wrap:wrap;gap:10px}
.pill{display:inline-block;margin:0}
.pill input{position:absolute;opacity:0;width:1px;height:1px}
.pill span{display:inline-flex;align-items:center;min-height:46px;padding:0 22px;border:2px solid ${c.ink};border-radius:999px;font-weight:700;cursor:pointer;background:#fff;box-shadow:3px 3px 0 var(--tint);transition:transform .12s}
.pill span:hover{transform:translateY(-2px)}
.pill input:checked+span{background:${c.ink};color:#fff}
.pill input:focus-visible+span{outline:3px solid ${c.sky};outline-offset:2px}
.hero .lede{max-width:60ch}
.join{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:0 34px;margin-top:6px;align-items:stretch}
.about{border-left:2px dashed #d9d0c3;padding-left:34px;margin-top:14px;display:flex;flex-direction:column}
.about p:last-child{margin-top:auto;margin-bottom:0}
.join form{max-width:none}
.join .trust{margin-bottom:0}
.about h3{font:700 28px/1.1 ${f.hand};margin:0 0 8px}
.about p{font-size:15px;margin:0 0 14px}.about .small{font-size:14px;color:${c.soft}}
@media (max-width:760px){.join{grid-template-columns:1fr}.about{border-left:0;border-top:2px dashed #d9d0c3;padding:18px 0 0;margin-top:24px}}
.list .lede{max-width:68ch}
.when{display:inline-block;font-size:12px;font-weight:700;background:${c.sun};border-radius:999px;padding:2px 10px}
.card h3{margin:0 0 2px;font-size:18px;line-height:1.3}
.card h3 a{text-decoration:none}.card h3 a:hover{text-decoration:underline}
.where{font-size:13px;color:${c.soft}}
.card p{margin:8px 0 0;font-size:15px}
.meta{font-size:13px;margin-top:8px;color:${c.soft}}.meta b{color:${c.ink}}
footer{font-size:13px;color:${c.soft};margin:24px 0 0}
@media (max-width:760px){main{max-width:none!important}.doodles .far{display:none}.doodles svg{width:calc(var(--s)*.7);height:calc(var(--s)*.7)}}
@media (max-width:520px){main{margin:40px auto}.panel{padding:24px 18px;box-shadow:4px 4px 0 ${c.ink}}h1{font-size:44px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}`;

export function layout(
  cfg: SiteConfig,
  p: { title: string; description: string; path: string; body: string; width?: "form" | "list" | "narrow"; noindex?: boolean; head?: string },
): string {
  const url = `${cfg.siteUrl}${p.path}`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title><meta name="description" content="${esc(p.description)}"><link rel="canonical" href="${esc(url)}">
${p.noindex ? '<meta name="robots" content="noindex">' : ""}
<meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="website">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="${f.googleHref}">
<style>${CSS}</style>${p.head ?? ""}</head><body>
${doodleBackground()}
<main class="${p.width ?? "form"}" style="max-width:${WIDTH[p.width ?? "form"]}">${nav(cfg, p.path)}<div class="panel">
${p.body}
${p.path === "/" || !theme.instagram ? "" : `<footer>${igLink()}</footer>`}
</div></main>
${cfg.analyticsToken ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(cfg.analyticsToken)}"}'></script>` : ""}</body></html>`;
}

/** File-folder tabs: Home + one per city. Each tab has its own colour; the current one is white and joins the panel. */
function nav(cfg: SiteConfig, path: string): string {
  const links: [string, string][] = [["/", "Home"], ...(Object.keys(REGION_META) as Region[]).map((r): [string, string] => [`/${r}`, REGION_META[r].label])];
  return `<nav class="tabs" aria-label="Pages">${links
    .map(([href, label], i) => {
      const here = href === path;
      return `<a href="${cfg.basePath}${href}"${here ? ' aria-current="page"' : ` style="background:${[c.sun, c.mint, c.lilac][i % 3]}"`}>${label}</a>`;
    })
    .join("")}</nav>`;
}

const IG_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>`;
export const igLink = () =>
  theme.instagram ? `<a class="ig" href="https://www.instagram.com/${esc(theme.instagram)}/" rel="noopener">${IG_ICON}@${esc(theme.instagram)}</a>` : "";

const ERRORS: Record<string, string> = {
  "invalid-email": "That email address doesn't look right.",
  "invalid-region": "Please pick your city.",
  "no-consent": "Please tick the box so we can email you.",
  "bot-check-failed": "The \"are you human\" check didn't go through. Please try again.",
};

/** Signup form. City is a row of pill buttons (styled like the tabs), not a native dropdown. */
export function signupForm(cfg: SiteConfig, preset: Region = "seattle", withTrust = true): string {
  const pills = (Object.keys(REGION_META) as Region[])
    .map(
      (r, i) =>
        `<label class="pill"><input type="radio" name="region" value="${r}"${r === preset ? " checked" : ""} required><span style="--tint:${[c.mint, c.lilac, c.sun, c.sky][i % 4]}">${REGION_META[r].label}</span></label>`,
    )
    .join("");
  return `<form method="post" action="${cfg.basePath}/api/subscribe">
<label for="email">Your email</label><input id="email" name="email" type="email" required autocomplete="email" placeholder="you@example.com">
<div class="label" id="city-label">Your city</div><div class="cities" role="radiogroup" aria-labelledby="city-label">${pills}</div>
<div class="consent"><input id="consent" name="consent" type="checkbox" value="yes" required><label for="consent">${esc(CONSENT_TEXT)}</label></div>
${cfg.staticNotice ? "" : `<div class="cf-turnstile" data-sitekey="${esc(cfg.turnstileSiteKey)}" style="margin:0 0 14px"></div>`}
<button type="submit">Send me the weekly calls</button>
${withTrust ? `<p class="trust">${esc(theme.trustNote)}${theme.instagram ? `<br>Say hi: ${igLink()}` : ""}</p>` : ""}</form>${
    cfg.staticNotice
      ? `<script>{const f=document.currentScript.previousElementSibling;f.addEventListener("submit",e=>{e.preventDefault();if(f.querySelector(".msg"))return;const p=document.createElement("p");p.className="msg";p.style.marginTop="14px";p.textContent=${JSON.stringify(cfg.staticNotice)};f.append(p)})}</script>`
      : ""
  }`;
}

const TURNSTILE_TAG = '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>';
const turnstile = (cfg: SiteConfig) => (cfg.staticNotice ? "" : TURNSTILE_TAG);

const title = (text: string) => `<h1>${esc(text)}</h1>${UNDERLINE}`;

/** Home: title, a line about it, and the signup form. City lists live behind the tabs. */
export function landingPage(cfg: SiteConfig, _counts: Record<Region, number>, error?: string, _closingSoon: Opportunity[] = []): string {
  return layout(cfg, {
    title: "Art Calls in your city! Weekly open calls for artists in Seattle and Vancouver",
    description: "The best open calls for visual artists in Seattle and Vancouver: exhibitions, grants, residencies, public art, group events and art walks. Free weekly email.",
    path: "/",
    head: turnstile(cfg),
    body: `<div class="hero">${title(theme.productName)}
<p class="lede">The best open calls for visual artists near you: exhibitions, grants, residencies, public art, group events and art walks. Stay up to date with what's happening in your local art community!</p>
${error && ERRORS[error] ? `<p class="msg">${esc(ERRORS[error]!)}</p>` : ""}
<div class="join"><div>${signupForm(cfg, "seattle", false)}<p class="trust">${esc(theme.trustNote)}</p></div>
<aside class="about"><h3>Where these calls come from</h3>
<p>${esc(theme.sourcesNote)}</p>
<p>The list gets refreshed every Sunday.</p>
${theme.instagram ? `<p>Anything missing? Hit me up:<br>${igLink()}</p>` : ""}</aside></div></div>`,
  });
}

/** The open calls with the nearest deadlines, across all regions, for the home page. */
export function closingSoon(calls: Opportunity[], today: string): Opportunity[] {
  return calls.filter((c) => c.status === "open" && c.deadline > today).sort((a, b) => a.deadline.localeCompare(b.deadline));
}

export function callCard(o: Opportunity, i: number): string {
  const where = [o.organization, o.city ?? (o.region === "remote" ? "Remote / online" : "")].filter(Boolean).join(" · ");
  const fee = o.isFree ? "<b>Free to enter</b>" : o.entry_fee ? `Entry fee: ${esc(o.entry_fee)}` : "";
  const meta = [fee, o.compensation ? esc(o.compensation) : ""].filter(Boolean).join(" · ");
  // Wide screens: what it is on the left, deadline + money on the right. Phones: stacked, deadline first.
  return `<article class="card" style="box-shadow:4px 4px 0 ${accent(i)}">
<div><h3><a href="${esc(o.url)}" rel="nofollow noopener">${esc(o.title)}</a></h3><div class="where">${esc(where)}</div><p>${esc(o.summary)}</p></div>
<div class="side"><span class="when">Deadline ${esc(prettyDate(o.deadline))}</span>${meta ? `<div class="meta">${meta}</div>` : ""}</div></article>`;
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
    width: "list",
    head: turnstile(cfg),
    body: `${title(`Open calls in ${meta.label}`)}
<p class="lede">${local.length} calls in ${esc(meta.long)}, and ${remote.length} you can apply to from anywhere. Updated every Monday.</p>
${local.length ? `<div class="cards">${local.map(callCard).join("")}</div>` : "<p>No open local calls right now. Check back Monday.</p>"}
${remote.length ? `<h2>Remote and online</h2><div class="cards">${remote.map((o, i) => callCard(o, i + local.length)).join("")}</div>` : ""}
<h2>Get these every Monday</h2>${signupForm(cfg, region)}
<a class="back" href="${cfg.basePath}/">← Back to home</a>`,
  });
}

export function messagePage(cfg: SiteConfig, heading: string, html: string): string {
  return layout(cfg, { title: heading, description: heading, path: "/", noindex: true, width: "narrow", body: `${title(heading)}${html}` });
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
