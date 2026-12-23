/**
 * The website's pages. Each one is a small composition of the shared layout (ui/layout.ts)
 * and components (ui/components.ts); look and feel come from shared/brand.
 */
import { theme } from "../../shared/brand/theme";
import { PLACES, placeInfo, REGIONS, REGION_KEYS, type RegionCode } from "../../shared/config/regions";
import { esc } from "../../shared/html";
import type { Opportunity } from "../../shared/types/opportunity";
import { liveCategories, openCallsIn, openCallsInCategory } from "../curate/view";
import { categoryBySlug, MIN_CALLS } from "../../shared/config/categories";
import { TOGGLES } from "../../shared/config/toggles";
import { cardList, errorMessage, faqList, founderCard, igLink, pageTitle, signupForm, trustNote, turnstileHead } from "./ui/components";
import { layout, type SiteConfig } from "./ui/layout";
import { FAQ } from "./faq";
import { placePageData, placeSummary, websiteData } from "./geo";
import { monthYear } from "../../shared/dates";

export type { SiteConfig } from "./ui/layout";
export { callCard, igLink } from "./ui/components";

const cityNames = REGION_KEYS.map((r) => REGIONS[r].label).join(" and ");

/** Home: title and intro, then the form (left) and where the calls come from (right). */
export function landingPage(cfg: SiteConfig, error?: string): string {
  return layout(cfg, {
    title: `Open calls for artists in ${cityNames} | ${theme.productName}`,
    description: `The best open calls for visual artists in ${cityNames}: exhibitions, grants, residencies, public art, group events and art walks. Free weekly email.`,
    path: "/",
    data: websiteData(cfg),
    head: turnstileHead(cfg),
    body: `<div class="hero">${pageTitle(theme.productName)}
<p class="lede">The best open calls for visual artists near you: exhibitions, grants, residencies, public art, group events and art walks. Stay up to date with what's happening in your local art community!</p>
${errorMessage(error)}
<div class="join"><div>${signupForm(cfg, { trust: false })}${trustNote()}</div>
${founderCard(cfg)}</div></div>
${faqList(FAQ)}`,
  });
}

/** About: who Ayushi is, the vision, her art, and how to get involved. */
export function aboutPage(cfg: SiteConfig): string {
  const f = theme.founder;
  const sections = theme.about
    .map((s) => `<section><h2>${esc(s.heading)}</h2>${s.text.map((t) => `<p>${esc(t)}</p>`).join("")}</section>`)
    .join("\n");
  const contact = [`<a href="mailto:${esc(f.email)}?subject=${encodeURIComponent("Art Calls")}">${esc(f.email)}</a>`, theme.instagram ? igLink() : ""].filter(Boolean).join(" · ");
  return layout(cfg, {
    title: `About | ${theme.productName}`,
    description: `${f.name} is an artist in Seattle, formerly Vancouver, who paints with coffee. ${theme.productName} is her free list of open calls for visual artists.`,
    path: "/about",
    markdown: false,
    footer: false,
    body: `<div class="aboutpage">
<div class="me">${f.photo ? `<img class="face big" src="${cfg.basePath}/assets/${esc(f.photo)}" alt="${esc(f.name)}, smiling on a mountain trail" width="150" height="150">` : ""}
<div>${pageTitle(f.hello)}<p class="lede">${esc(f.intro)} ${esc(f.line)}.</p></div></div>
${sections}
<p class="contact">${contact}</p>
<a class="back" href="${cfg.basePath}/">← Get the calls every Monday</a></div>`,
  });
}

/** One place's open calls, soonest deadline first: a city page, or the Remote page. The evergreen SEO pages. */
export function placePage(cfg: SiteConfig, place: RegionCode, calls: Opportunity[], today: string): string {
  const info = placeInfo(place);
  const open = openCallsIn(calls, place, today);
  const isRemote = place === "remote";
  return layout(cfg, {
    // Search-friendly: the phrase people type first, then the count and month so results look fresh.
    title: `${isRemote ? "Remote calls for artists" : `Calls for artists in ${info.label}`}: ${open.length} open now (${monthYear(today)})`,
    description: `${open.length} ${isRemote ? "remote and online open calls for visual artists" : `open calls for visual artists in ${info.long}`}. Exhibitions, grants, residencies and public art, updated every week.`,
    path: `/${place}`,
    data: placePageData(cfg, place, open, today),
    body: `<div class="list">${pageTitle(isRemote ? "Remote and online calls" : `Open calls in ${info.label}`)}
<p class="lede">${esc(placeSummary(place, open, today))} Updated every week.</p>
${browseLinks(cfg, place, calls, today)}
${open.length ? cardList(open) : "<p>Nothing open right now. Check back Monday.</p>"}
<a class="back" href="${cfg.basePath}/">← Get these every Monday</a></div>`,
  });
}

/** "Browse: Exhibition calls (10) · Art grants (3)": links to the place's browse-by pages that exist right now. */
function browseLinks(cfg: SiteConfig, place: RegionCode, calls: Opportunity[], today: string, current?: string): string {
  const live = liveCategories(calls, place, today);
  const cat = current ? categoryBySlug(current) : undefined;
  const shown = cat ? openCallsInCategory(calls, place, cat, today) : openCallsIn(calls, place, today);
  // On/off filters (shared/config/toggles.ts), shown only where they'd change the list.
  const toggles = TOGGLES.filter((t) => shown.some(t.matches) && !shown.every(t.matches))
    .map((t) => `<label class="chip toggle"><input type="checkbox" id="only-${t.id}"> ${esc(t.label)}</label>`)
    .join("");
  if (!live.length && !toggles) return "";
  const links = live.map(({ category, count }) =>
    category.slug === current
      ? `<span class="chip on" aria-current="page">${esc(category.heading)} (${count})</span>`
      : `<a class="chip" href="${cfg.basePath}/${place}/${category.slug}">${esc(category.heading)} (${count})</a>`,
  );
  const all = current ? `<a class="chip" href="${cfg.basePath}/${place}">All calls</a>` : "";
  return `<nav class="browse" aria-label="Browse by type">${all}${links.join("")}${toggles}</nav>`;
}

/**
 * A browse-by page, e.g. "Art grants in Seattle". Returns null when the category doesn't exist or has
 * fewer than MIN_CALLS open calls, so the route can answer 404 instead of serving a thin page.
 */
export function categoryPage(cfg: SiteConfig, place: RegionCode, slug: string, calls: Opportunity[], today: string): string | null {
  const category = categoryBySlug(slug);
  if (!category) return null;
  const open = openCallsInCategory(calls, place, category, today);
  if (open.length < MIN_CALLS) return null;
  const info = placeInfo(place);
  const where = place === "remote" ? "(remote and online)" : `in ${info.label}`;
  const name = `${category.heading} ${where}`;
  const free = open.filter((o) => o.isFree).length;
  return layout(cfg, {
    title: `${name}: ${open.length} open now (${monthYear(today)})`,
    description: `${open.length} open ${category.about} ${place === "remote" ? "you can apply to from anywhere" : `in ${info.long}`}, soonest deadline first. Updated every week.`,
    path: `/${place}/${slug}`,
    data: placePageData(cfg, place, open, today, { slug, name }),
    body: `<div class="list">${pageTitle(name)}
<p class="lede">${esc(`${open.length} open ${category.about} ${place === "remote" ? "you can apply to from anywhere" : `in ${info.long}`}${free ? `; ${free} free to enter` : ""}.`)} Updated every week.</p>
${browseLinks(cfg, place, calls, today, slug)}
${cardList(open)}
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

export function sitemap(cfg: SiteConfig, today: string, calls: Opportunity[] = []): string {
  const browse = PLACES.flatMap((p) => liveCategories(calls, p, today).map(({ category }) => `/${p}/${category.slug}`));
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", ...PLACES.map((p) => `/${p}`), "/about", ...browse]
    .map((u) => `<url><loc>${cfg.siteUrl}${u}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq></url>`)
    .join("")}</urlset>`;
}

export function robots(cfg: SiteConfig): string {
  return `User-agent: *\nDisallow: ${cfg.basePath}/go/\nDisallow: ${cfg.basePath}/unsubscribe\n\n# AI answer engines are welcome. Plain-text index: ${cfg.siteUrl}/llms.txt\n\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`;
}
