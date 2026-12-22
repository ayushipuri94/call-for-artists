/**
 * The home page FAQ. Short, direct answers: people skim them, and AI answer engines quote them.
 * Shown on the page and described as schema.org FAQPage data (geo.ts), from this one list.
 */
import { theme } from "../../shared/brand/theme";
import { REGIONS, REGION_KEYS } from "../../shared/config/regions";

export interface Faq {
  q: string;
  a: string; // plain text
}

const cities = REGION_KEYS.map((r) => REGIONS[r].long).join(", and ");

export const FAQ: Faq[] = [
  {
    q: "What is a call for artists?",
    a: "An open invitation from a gallery, festival, city or arts group for artists to apply: to show work in an exhibition, paint a mural, win a grant or prize, or join a residency.",
  },
  {
    q: "What kind of art is listed?",
    a: "Visual art: painting, drawing, photography, printmaking, sculpture, murals, mixed media and more. Each call says what it accepts.",
  },
  {
    q: "Which places does it cover?",
    a: `${cities.charAt(0).toUpperCase()}${cities.slice(1)}. Calls you can enter from anywhere are on the Remote page.`,
  },
  {
    q: "Is it free?",
    a: "Yes, the list and the weekly email are free. Some calls charge an entry fee; each one says so, and free-to-enter calls are marked.",
  },
  {
    q: "How often is it updated?",
    a: "Every week. New calls are added, closed ones drop off, and the email goes out every Monday morning.",
  },
  {
    q: "Who's behind this?",
    a: `Ayushi, an amateur artist who spent five years in Vancouver and now lives in Seattle. She draws as ${theme.brandName}. Finding real opportunities took her years of networking, so she made the list she wishes she had: checked calls, in one place, free.`,
  },
];
