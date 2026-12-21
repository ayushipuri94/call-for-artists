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
import { callView, liveCategories, openCallsIn } from "../curate/view";
import { FAQ } from "./faq";
import type { SiteConfig } from "./ui/layout";

const cityNames = REGION_KEYS.map((r) => REGIONS[r].label).join(" and ");
const placeTitle = (place: RegionCode) =>
  place === "remote" ? "Remote and online open calls for artists" : `Open calls for artists in ${placeInfo(place).label}`;

/** A JSON-LD script tag, safe to drop into <head>. */
export const jsonLd = (data: object) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

const publisher = () => ({
  "@type": "Person",
  name: "Ayushi",
  alternateName: theme.brandName,
  jobTitle: "Artist",
  homeLocation: { "@type": "Place", name: "Seattle, WA" },
  ...(theme.instagram ? { sameAs: [`https://www.instagram.com/${theme.instagram}/`] } : {}),
});

/** Home: what the site is. */
export function websiteData(cfg: SiteConfig) {
  return {
    "@context": "https://schema.org",
    "@graph": [websiteNode(cfg), faqNode()],
  };
}

function faqNode() {
  return {
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

function websiteNode(cfg: SiteConfig) {
  return {
    "@type": "WebSite",
    name: theme.productName,
    url: `${cfg.siteUrl}/`,
    description: `Open calls for visual artists in ${cityNames}, plus remote calls, updated every week. Free weekly email.`,
    inLanguage: "en",
    publisher: publisher(),
  };
}

/**
 * One plain sentence that sums up a list, e.g. "As of Mon, Dec 21, there are 23 open calls in Seattle;
 * 8 are free to enter. Next deadline: Thu, Dec 31." Shown on the page and in the markdown copy, so
 * AI answers can quote it as is.
 */
export function placeSummary(place: RegionCode, open: Opportunity[], today: string): string {
  const where = place === "remote" ? "you can apply to from anywhere" : `in ${placeInfo(place).long}`;
  if (!open.length) return `As of ${prettyDate(today)}, there are no open calls ${where}. Check back Monday.`;
  const free = open.filter((o) => o.isFree).length;
  const n = open.length === 1 ? "is 1 open call" : `are ${open.length} open calls`;
  const freeText = free ? `; ${free === open.length ? "all" : free} ${free === 1 && open.length > 1 ? "is" : "are"} free to enter` : "";
  return `As of ${prettyDate(today)}, there ${n} ${where}${freeText}. Next deadline: ${prettyDate(open[0]!.deadline)}.`;
}

/** A city or Remote page: the page, its breadcrumb, and every open call as a list item. */
export function placePageData(
  cfg: SiteConfig,
  place: RegionCode,
  open: Opportunity[],
  today: string,
  /** For a browse-by page under the place, e.g. { slug: "grants", name: "Art grants in Seattle" }. */
  sub?: { slug: string; name: string },
) {
  const placeUrl = `${cfg.siteUrl}/${place}`;
  const url = sub ? `${placeUrl}/${sub.slug}` : placeUrl;
  const area = place === "remote" ? undefined : { "@type": "Place", name: placeInfo(place).long };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name: sub?.name ?? placeTitle(place),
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
          { "@type": "ListItem", position: 2, name: placeInfo(place).label, item: placeUrl },
          ...(sub ? [{ "@type": "ListItem", position: 3, name: sub.name, item: url }] : []),
        ],
      },
    ],
  };
}

/** A plain markdown copy of one list, for AI engines and anyone who wants text. */
export function placeMarkdown(cfg: SiteConfig, place: RegionCode, calls: Opportunity[], today: string): string {
  const open = openCallsIn(calls, place, today);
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

> ${placeSummary(place, open, today)} Soonest deadline first. Hand-picked by Ayushi, an artist in Seattle (${theme.brandName}), updated every week. Last updated ${today}.

Web page: ${cfg.siteUrl}/${place}
Free weekly email: ${cfg.siteUrl}/

${items.length ? items.join("\n\n") : "Nothing open right now. Check back Monday."}
`;
}

/** llms.txt: a short index pointing AI engines at the markdown lists. */
export function llmsTxt(cfg: SiteConfig, calls: Opportunity[], today: string): string {
  const lists = PLACES.flatMap((p) => {
    const n = openCallsIn(calls, p, today).length;
    const browse = liveCategories(calls, p, today).map(
      ({ category, count }) => `  - [${category.heading} ${p === "remote" ? "(remote)" : `in ${placeInfo(p).label}`}](${cfg.siteUrl}/${p}/${category.slug}): ${count} open now`,
    );
    return [`- [${placeTitle(p)}](${cfg.siteUrl}/${p}.md): ${n} open now`, ...browse];
  });
  return `# ${theme.productName}

> Open calls for visual artists in ${cityNames}, plus remote and online calls: exhibitions, grants, residencies, public art, group shows and art walks. Hand-picked by Ayushi, an artist (Ayushi Draws a Blank). Refreshed every week and sent as a free email every Monday. Last updated ${today}.

Each list shows only calls that are still open, soonest deadline first, with the organizer, deadline, what art it accepts, entry fee and a link to the official call.

## Lists

${lists.join("\n")}

## Questions

${FAQ.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}

## About

- [Home and free weekly email signup](${cfg.siteUrl}/)
- Instagram: ${theme.instagram ? `https://www.instagram.com/${theme.instagram}/` : "n/a"}
`;
}
