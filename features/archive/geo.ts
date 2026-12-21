/**
 * GEO (generative engine optimization): what AI answer engines (ChatGPT, Perplexity, Google AI
 * Overviews, Claude) read to find and cite the site.
 *  - structured data (schema.org JSON-LD) describing each list and every call in it
 *  - plain markdown copies of each list, indexed by llms.txt (https://llmstxt.org)
 * Built from the same CallView as the cards and the email, so the wording always matches.
 */
import { theme } from "../../shared/brand/theme";
import { PLACES, placeInfo, REGIONS, REGION_KEYS, type RegionCode } from "../../shared/config/regions";
import { prettyDate } from "../../shared/dates";
import type { Opportunity } from "../../shared/types/opportunity";
import { callView, openCallsIn } from "../curate/view";
import type { SiteConfig } from "./ui/layout";

const cityNames = REGION_KEYS.map((r) => REGIONS[r].label).join(" and ");
const placeTitle = (place: RegionCode) =>
  place === "remote" ? "Remote and online open calls for artists" : `Open calls for artists in ${placeInfo(place).label}`;

/** A JSON-LD script tag, safe to drop into <head>. */
export const jsonLd = (data: object) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

const publisher = () => ({
  "@type": "Person",
  name: "Ayushi",
  ...(theme.instagram ? { sameAs: [`https://www.instagram.com/${theme.instagram}/`] } : {}),
});

/** Home: what the site is. */
export function websiteData(cfg: SiteConfig) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: theme.productName,
    url: `${cfg.siteUrl}/`,
    description: `Open calls for visual artists in ${cityNames}, plus remote calls, updated every week. Free weekly email.`,
    inLanguage: "en",
    publisher: publisher(),
  };
}

/** A city or Remote page: the page, its breadcrumb, and every open call as a list item. */
export function placePageData(cfg: SiteConfig, place: RegionCode, open: Opportunity[], today: string) {
  const url = `${cfg.siteUrl}/${place}`;
  const area = place === "remote" ? undefined : { "@type": "Place", name: placeInfo(place).long };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name: placeTitle(place),
        dateModified: today,
        inLanguage: "en",
        isPartOf: { "@type": "WebSite", name: theme.productName, url: `${cfg.siteUrl}/` },
        ...(area ? { spatialCoverage: area } : {}),
        publisher: publisher(),
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: open.length,
          itemListOrder: "https://schema.org/ItemListOrderAscending",
          itemListElement: open.map((o, i) => {
            const v = callView(o);
            return {
              "@type": "ListItem",
              position: i + 1,
              item: {
                "@type": "CreativeWork",
                name: v.title,
                url: v.url,
                description: v.summary,
                expires: o.deadline,
                provider: { "@type": "Organization", name: o.organization },
                ...(o.city ? { spatialCoverage: { "@type": "Place", name: o.city } } : {}),
                ...(v.accepts ? { genre: v.accepts } : {}),
                isAccessibleForFree: v.isFree,
              },
            };
          }),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: theme.productName, item: `${cfg.siteUrl}/` },
          { "@type": "ListItem", position: 2, name: placeInfo(place).label, item: url },
        ],
      },
    ],
  };
}

/** A plain markdown copy of one list, for AI engines and anyone who wants text. */
export function placeMarkdown(cfg: SiteConfig, place: RegionCode, calls: Opportunity[], today: string): string {
  const open = openCallsIn(calls, place, today);
  const where = place === "remote" ? "that you can apply to from anywhere" : `in ${placeInfo(place).long}`;
  const items = open.map((o) => {
    const v = callView(o);
    const facts = [
      `- Organization: ${o.organization}${o.city ? ` (${o.city})` : ""}`,
      `- Deadline: ${prettyDate(o.deadline)}, ${o.deadline.slice(0, 4)} (${o.deadline})`,
      v.accepts && `- Accepts: ${v.accepts}`,
      v.fee && `- Entry: ${v.fee}`,
      v.compensation && `- Pay or prize: ${v.compensation}`,
      `- Details and how to apply: ${v.url}`,
    ].filter(Boolean);
    return `## ${v.title}\n\n${v.summary}\n\n${facts.join("\n")}`;
  });
  return `# ${placeTitle(place)}

> ${open.length} open calls for visual artists ${where}, soonest deadline first. Hand-picked by Ayushi (Ayushi Draws a Blank), updated every Monday. Last updated ${today}.

Web page: ${cfg.siteUrl}/${place}
Free weekly email: ${cfg.siteUrl}/

${items.length ? items.join("\n\n") : "Nothing open right now. Check back Monday."}
`;
}

/** llms.txt: a short index pointing AI engines at the markdown lists. */
export function llmsTxt(cfg: SiteConfig, calls: Opportunity[], today: string): string {
  const lists = PLACES.map((p) => {
    const n = openCallsIn(calls, p, today).length;
    return `- [${placeTitle(p)}](${cfg.siteUrl}/${p}.md): ${n} open now`;
  });
  return `# ${theme.productName}

> Open calls for visual artists in ${cityNames}, plus remote and online calls: exhibitions, grants, residencies, public art, group shows and art walks. Hand-picked by Ayushi, an artist (Ayushi Draws a Blank). Refreshed every week and sent as a free email every Monday. Last updated ${today}.

Each list shows only calls that are still open, soonest deadline first, with the organizer, deadline, what art it accepts, entry fee and a link to the official call.

## Lists

${lists.join("\n")}

## About

- [Home and free weekly email signup](${cfg.siteUrl}/)
- Instagram: ${theme.instagram ? `https://www.instagram.com/${theme.instagram}/` : "n/a"}
`;
}
