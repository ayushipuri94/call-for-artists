/**
 * On/off filters above the list on city and browse pages, e.g. "Free to enter only".
 * Ticking one hides every card that doesn't match, with CSS alone (no reload, no script).
 * A toggle only shows on a page where it would change the list (some calls match, some don't).
 * To add one, add an entry here: the card classes and the CSS rule follow from it.
 */
import type { Opportunity } from "../types/opportunity";

export interface Toggle {
  id: string; // short, used in the checkbox id and card class: letters and dashes
  label: string;
  matches: (o: Opportunity) => boolean;
}

export const TOGGLES: readonly Toggle[] = [{ id: "free", label: "Free to enter only", matches: (o) => o.isFree }];

/** Card classes for the toggles a call matches, e.g. " t-free". */
export const toggleClasses = (o: Opportunity) => TOGGLES.filter((t) => t.matches(o)).map((t) => ` t-${t.id}`).join("");

/** One CSS rule per toggle: when it's ticked, hide cards without its class. */
export const toggleCss = () => TOGGLES.map((t) => `body:has(#only-${t.id}:checked) .card:not(.t-${t.id}){display:none}`).join("\n");
