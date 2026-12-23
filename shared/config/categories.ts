/**
 * Browse-by pages: one page per kind of call in a place, e.g. /seattle/grants, /remote/photography.
 * A page only exists while it has at least MIN_CALLS open calls, so search engines never see thin pages.
 * Matching uses Muse's `type` and `mediums` columns. To add a page, add an entry here.
 */
export const MIN_CALLS = 3;

/** Calls open to any medium also count for every medium page (a painter can enter them). */
const ALL_MEDIA = /\b(all|any)\b.*\b(media|mediums?|disciplines?)\b|^all$|^visual art$/i;

export interface Category {
  slug: string; // URL part
  heading: string; // "Art grants", used as "Art grants in Seattle"
  about: string; // short phrase for descriptions
  kind: "type" | "medium";
  /** Muse `type` values (kind "type") or medium keywords (kind "medium"). */
  terms: readonly string[];
}

export const CATEGORIES: readonly Category[] = [
  { slug: "exhibitions", heading: "Exhibition calls", about: "gallery shows and group exhibitions", kind: "type", terms: ["exhibition"] },
  { slug: "grants", heading: "Art grants", about: "grants, fellowships and awards", kind: "type", terms: ["grant"] },
  { slug: "public-art", heading: "Public art calls", about: "murals and public art commissions", kind: "type", terms: ["public-art", "public art", "commission"] },
  { slug: "residencies", heading: "Artist residencies", about: "residencies and studio programs", kind: "type", terms: ["residency"] },
  { slug: "competitions", heading: "Art competitions", about: "art contests and prizes", kind: "type", terms: ["competition"] },
  { slug: "art-markets", heading: "Art markets & fairs", about: "art markets, fairs and festival booths", kind: "type", terms: ["market"] },
  { slug: "other", heading: "Other calls", about: "other opportunities for artists", kind: "type", terms: ["other"] },
  { slug: "photography", heading: "Photography calls", about: "calls open to photographers", kind: "medium", terms: ["photograph"] },
  { slug: "sculpture", heading: "Sculpture calls", about: "calls open to sculptors and 3D work", kind: "medium", terms: ["sculpt", "3d", "installation", "ceramic"] },
];

export const categoryBySlug = (slug: string) => CATEGORIES.find((c) => c.slug === slug);

/** Does a call belong on a category's page? */
export function inCategory(c: Category, call: { type?: string | undefined; mediums?: string | undefined }): boolean {
  if (c.kind === "type") return c.terms.includes((call.type ?? "").trim().toLowerCase());
  const mediums = (call.mediums ?? "").toLowerCase().split(/\s*[;,]\s*/).filter(Boolean);
  return mediums.some((m) => ALL_MEDIA.test(m) || c.terms.some((t) => m.includes(t)));
}
