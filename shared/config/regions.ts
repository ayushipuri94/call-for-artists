/**
 * Every city lives here, and only here. The website tabs, city pages, signup buttons, email,
 * Monday jobs, sitemap and validation all read this list.
 *
 * To add a city: add an entry below, then add its sources to the Sheet and its area to the Muse rules.
 */
import type { theme } from "../brand/theme";

interface RegionInfo {
  label: string; // tab, buttons, email subject
  long: string; // city page intro + SEO description
  timezone: string;
  tint: keyof typeof theme.colors; // tab and button colour
  areas: readonly string[]; // towns that count as this city
}

export const REGIONS = {
  seattle: {
    label: "Seattle",
    long: "Seattle, Bellevue, Tacoma and the greater Seattle area",
    timezone: "America/Los_Angeles",
    tint: "mint",
    areas: ["Seattle", "Bellevue", "Redmond", "Kirkland", "Bothell", "Woodinville", "Renton", "Kent", "Tacoma", "Everett", "Edmonds", "Shoreline", "Lynnwood", "Issaquah", "Sammamish", "Burien", "Federal Way", "Mercer Island", "Bainbridge Island"],
  },
  vancouver: {
    label: "Vancouver",
    long: "Vancouver, Burnaby, Richmond, Surrey and Metro Vancouver",
    timezone: "America/Vancouver",
    tint: "lilac",
    areas: ["Vancouver", "Burnaby", "Richmond", "Surrey", "North Vancouver", "West Vancouver", "New Westminster", "Coquitlam", "Port Coquitlam", "Port Moody", "Delta", "White Rock", "Langley", "Maple Ridge", "Pitt Meadows"],
  },
} as const satisfies Record<string, RegionInfo>;

export type Region = keyof typeof REGIONS;
/** A call can also be "remote": open to anyone, shown in every city. */
export type RegionCode = Region | "remote";

export const REGION_KEYS = Object.keys(REGIONS) as Region[];

/** Remote / online calls get their own page and tab, shown after the cities. */
export const REMOTE = { label: "Remote", long: "remote and online calls you can apply to from anywhere", tint: "sky" } as const;
/** Every page with a list of calls: each city, then Remote. */
export const PLACES: RegionCode[] = [...REGION_KEYS, "remote"];
export const placeInfo = (p: RegionCode) => (p === "remote" ? REMOTE : REGIONS[p]);
export const isRegion = (v: string): v is Region => Object.hasOwn(REGIONS, v);
export const regionLabel = (r: RegionCode) => (r === "remote" ? "Remote / online" : REGIONS[r].label);

export const REGION_AREAS: Record<string, string[]> = Object.fromEntries(
  REGION_KEYS.map((k) => [k, [...REGIONS[k].areas]]),
);

/** One value per city, e.g. a count of open calls. */
export const perRegion = <T>(fn: (r: Region) => T) => Object.fromEntries(REGION_KEYS.map((r) => [r, fn(r)])) as Record<Region, T>;
