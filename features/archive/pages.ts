/**
 * The website's pages. Each one is a small composition of the shared layout (ui/layout.ts)
 * and components (ui/components.ts); look and feel come from shared/brand.
 */
import { theme } from "../../shared/brand/theme";
import { PLACES, placeInfo, REGIONS, REGION_KEYS, type RegionCode } from "../../shared/config/regions";
import { esc } from "../../shared/html";
import type { Opportunity } from "../../shared/types/opportunity";
import { openCallsIn } from "../curate/view";
import { cardList, errorMessage, igLink, pageTitle, signupForm, trustNote, turnstileHead } from "./ui/components";
import { layout, type SiteConfig } from "./ui/layout";
import { placePageData, websiteData } from "./geo";
import { prettyDate } from "../../shared/dates";

export type { SiteConfig } from "./ui/layout";
export { callCard, igLink } from "./ui/components";

const cityNames = REGION_KEYS.map((r) => REGIONS[r].label).join(" and ");

/** Home: title and intro, then the form (left) and where the calls come from (right). */
export function landingPage(cfg: SiteConfig, error?: string): string {
  return layout(cfg, {
    title: `${theme.productName} Weekly open calls for artists in ${cityNames}`,
    description: `The best open calls for visual artists in ${cityNames}: exhibitions, grants, residencies, public art, group events and art walks. Free weekly email.`,
    path: "/",
    data: websiteData(cfg),
    head: turnstileHead(cfg),
    body: `<div class="hero">${pageTitle(theme.productName)}
<p class="lede">The best open calls for visual artists near you: exhibitions, grants, residencies, public art, group events and art walks. Stay up to date with what's happening in your local art community!</p>
${errorMessage(error)}
<div class="join"><div>${signupForm(cfg, { trust: false })}${trustNote()}</div>
<aside class="about"><h3>Where these calls come from</h3>
<p>${esc(theme.sourcesNote)}</p>
<p>The list gets refreshed every Sunday.</p>
${theme.instagram ? `<p>Anything missing? Hit me up:<br>${igLink()}</p>` : ""}</aside></div></div>`,
  });
}

/** One place's open calls, soonest deadline first: a city page, or the Remote page. The evergreen SEO pages. */
export function placePage(cfg: SiteConfig, place: RegionCode, calls: Opportunity[], today: string): string {
  const info = placeInfo(place);
  const open = openCallsIn(calls, place, today);
  const isRemote = place === "remote";
  return layout(cfg, {
    title: isRemote ? `Remote open calls for artists (${open.length} open now)` : `Open calls for artists in ${info.label} (${open.length} open now)`,
    description: `${open.length} ${isRemote ? "remote and online open calls for visual artists" : `open calls for visual artists in ${info.long}`}. Exhibitions, grants, residencies and public art, updated every week.`,
    path: `/${place}`,
    data: placePageData(cfg, place, open, today),
    body: `<div class="list">${pageTitle(isRemote ? "Remote and online calls" : `Open calls in ${info.label}`)}
<p class="lede">${open.length} ${isRemote ? "calls you can apply to from anywhere" : `calls in ${esc(info.long)}`}. Updated every Monday, last on <time datetime="${today}">${prettyDate(today)}</time>.</p>
${open.length ? cardList(open) : "<p>Nothing open right now. Check back Monday.</p>"}
<a class="back" href="${cfg.basePath}/">← Get these every Monday</a></div>`,
  });
}

export const regionPage = placePage;
export const remotePage = (cfg: SiteConfig, calls: Opportunity[], today: string) => placePage(cfg, "remote", calls, today);

/** Short pages: thanks, unsubscribed, not found. */
export function messagePage(cfg: SiteConfig, heading: string, html: string): string {
  return layout(cfg, { title: heading, description: heading, path: "/", noindex: true, width: "narrow", body: `${pageTitle(heading)}${html}` });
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
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", ...PLACES.map((p) => `/${p}`)]
    .map((u) => `<url><loc>${cfg.siteUrl}${u}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq></url>`)
    .join("")}</urlset>`;
}

export function robots(cfg: SiteConfig): string {
  return `User-agent: *\nDisallow: ${cfg.basePath}/go/\nDisallow: ${cfg.basePath}/unsubscribe\n\n# AI answer engines are welcome. Plain-text index: ${cfg.siteUrl}/llms.txt\n\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`;
}
