/** Metro -> towns that count as that region. Subscribers pick a metro; Muse tags region + city. */
export const REGIONS = {
  seattle: {
    label: "Seattle, WA",
    timezone: "America/Los_Angeles",
    areas: ["Seattle", "Bellevue", "Redmond", "Kirkland", "Bothell", "Woodinville", "Renton", "Kent", "Tacoma", "Everett", "Edmonds", "Shoreline", "Lynnwood", "Issaquah", "Sammamish", "Burien", "Federal Way", "Mercer Island", "Bainbridge Island"],
  },
  vancouver: {
    label: "Vancouver, BC",
    timezone: "America/Vancouver",
    areas: ["Vancouver", "Burnaby", "Richmond", "Surrey", "North Vancouver", "West Vancouver", "New Westminster", "Coquitlam", "Port Coquitlam", "Port Moody", "Delta", "White Rock", "Langley", "Maple Ridge", "Pitt Meadows"],
  },
} as const;

export const REGION_AREAS: Record<string, string[]> = Object.fromEntries(
  Object.entries(REGIONS).map(([k, v]) => [k, [...v.areas]]),
);
