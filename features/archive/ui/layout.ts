/**
 * The one page shell every website page uses: fonts, styles, doodle wallpaper, folder tabs, panel.
 * Pages only supply their title, path and body.
 */
import { doodleBackground } from "../../../shared/brand/doodles";
import { theme } from "../../../shared/brand/theme";
import { PLACES, placeInfo } from "../../../shared/config/regions";
import { esc } from "../../../shared/html";
import { igLink } from "./components";
import { CSS } from "./styles";

export interface SiteConfig {
  siteUrl: string; // "https://ayushidrawsablank.com/calls-for-artists"
  basePath: string; // "/calls-for-artists"
  turnstileSiteKey: string;
  analyticsToken?: string; // Cloudflare Web Analytics
  /** Static hosting (e.g. GitHub Pages) before the Worker is live: no bot check, signup shows a notice. */
  staticNotice?: string;
}

/** Panel widths. Home and city pages share one width so switching tabs only changes the height. */
const WIDTH = { wide: "min(860px, 86vw)", narrow: "460px" } as const;

export interface PageSpec {
  title: string;
  description: string;
  path: string; // "/", "/seattle"
  body: string;
  width?: keyof typeof WIDTH;
  noindex?: boolean;
  head?: string;
}

export function layout(cfg: SiteConfig, p: PageSpec): string {
  const url = `${cfg.siteUrl}${p.path}`;
  const width = p.width ?? "wide";
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title><meta name="description" content="${esc(p.description)}"><link rel="canonical" href="${esc(url)}">
${p.noindex ? '<meta name="robots" content="noindex">' : ""}
<meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="website">
<meta property="og:image" content="${esc(cfg.siteUrl)}/assets/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="${cfg.basePath}/favicon.svg">${p.path === "/" ? structuredData(cfg) : ""}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="${theme.fonts.googleHref}">
<style>${CSS}</style>${p.head ?? ""}</head><body>
${doodleBackground()}
<main class="${width}" style="max-width:${WIDTH[width]}">${tabs(cfg, p.path)}<div class="panel">
${p.body}
${p.path === "/" || !theme.instagram ? "" : `<footer>${igLink()}</footer>`}
</div></main>
${cfg.analyticsToken ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${esc(cfg.analyticsToken)}"}'></script>` : ""}</body></html>`;
}

/** File-folder tabs: Home, one per city (from the regions config), then Remote. The current tab is white and joins the panel. */
function tabs(cfg: SiteConfig, path: string): string {
  const links = [
    { href: "/", label: "Home", tint: theme.colors.sun },
    ...PLACES.map((p) => ({ href: `/${p}`, label: placeInfo(p).label, tint: theme.colors[placeInfo(p).tint] })),
  ];
  return `<nav class="tabs" aria-label="Pages">${links
    .map((l) => `<a href="${cfg.basePath}${l.href}"${l.href === path ? ' aria-current="page"' : ` style="background:${l.tint}"`}>${esc(l.label)}</a>`)
    .join("")}</nav>`;
}

/** Tells search engines what the site is (shown in results as the site name). */
function structuredData(cfg: SiteConfig): string {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: theme.productName,
    url: `${cfg.siteUrl}/`,
    description: "Open calls for visual artists in your city, updated every week.",
    publisher: { "@type": "Person", name: "Ayushi", ...(theme.instagram ? { sameAs: [`https://www.instagram.com/${theme.instagram}/`] } : {}) },
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}
