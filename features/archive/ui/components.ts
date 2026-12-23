/** Reusable pieces of the website. Each is used on more than one page, or by the Worker. */
import { doodleSvg, UNDERLINE } from "../../../shared/brand/doodles";
import { toggleClasses } from "../../../shared/config/toggles";
import { accent, theme } from "../../../shared/brand/theme";
import { REGIONS, REGION_KEYS, type Region } from "../../../shared/config/regions";
import { esc } from "../../../shared/html";
import type { Opportunity } from "../../../shared/types/opportunity";
import { callView } from "../../curate/view";
import { CONSENT_TEXT } from "../../signup/handler";
import type { SiteConfig } from "./layout";

/** Handwritten page title with the coral underline. */
export const pageTitle = (text: string) => `<h1>${esc(text)}</h1>${UNDERLINE}`;

const IG_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>`;
export const igLink = () =>
  theme.instagram ? `<a class="ig" href="https://www.instagram.com/${esc(theme.instagram)}/" rel="noopener">${IG_ICON}@${esc(theme.instagram)}</a>` : "";

export const SIGNUP_ERRORS: Record<string, string> = {
  "invalid-email": "That email address doesn't look right.",
  "invalid-region": "Please pick your city.",
  "no-consent": "Please tick the box so we can email you.",
  "bot-check-failed": "The \"are you human\" check didn't go through. Please try again.",
};
export const errorMessage = (code?: string) => (code && SIGNUP_ERRORS[code] ? `<p class="msg">${esc(SIGNUP_ERRORS[code]!)}</p>` : "");

/** The bot-check script, only when a Turnstile key is configured. */
export const turnstileHead = (cfg: SiteConfig) =>
  !cfg.turnstileSiteKey || cfg.staticNotice ? "" : '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>';

/** City buttons (one per city in the regions config), styled like the tabs. */
function cityPills(preset: Region): string {
  return REGION_KEYS.map(
    (r) =>
      `<label class="pill"><input type="radio" name="region" value="${r}"${r === preset ? " checked" : ""} required><span style="--tint:${theme.colors[REGIONS[r].tint]}">${esc(REGIONS[r].label)}</span></label>`,
  ).join("");
}

/** Signup form, used on the home page and at the bottom of each city page. */
export function signupForm(cfg: SiteConfig, opts: { preset?: Region; trust?: boolean } = {}): string {
  const preset = opts.preset ?? REGION_KEYS[0]!;
  return `<form method="post" action="${cfg.basePath}/api/subscribe" data-signup>
<input type="hidden" name="source"><input type="hidden" name="session">
<label for="email">Your email</label><input id="email" name="email" type="email" required autocomplete="email" placeholder="you@example.com">
<div class="label" id="city-label">Your city</div><div class="cities" role="radiogroup" aria-labelledby="city-label">${cityPills(preset)}</div>
<div class="consent"><input id="consent" name="consent" type="checkbox" value="yes" required><label for="consent">${esc(CONSENT_TEXT)}</label></div>
<div class="hp" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
${!cfg.turnstileSiteKey || cfg.staticNotice ? "" : `<div class="cf-turnstile" data-sitekey="${esc(cfg.turnstileSiteKey)}" style="margin:0 0 14px"></div>`}
<button type="submit">Send me the weekly calls</button>
${opts.trust === false ? "" : trustNote()}</form>${cfg.staticNotice ? staticNoticeScript(cfg.staticNotice) : ""}`;
}

export const trustNote = () => `<p class="trust">${esc(theme.trustNote)}</p>`;

/** On static hosting, show a friendly note instead of submitting. */
const staticNoticeScript = (text: string) =>
  `<script>{const f=document.currentScript.previousElementSibling;f.addEventListener("submit",e=>{e.preventDefault();if(f.querySelector(".msg"))return;const p=document.createElement("p");p.className="msg";p.style.marginTop="14px";p.textContent=${JSON.stringify(text)};f.append(p)})}</script>`;

/** One call, as a card. Text comes from the shared call view, so it matches the email exactly. */
export function callCard(o: Opportunity, i: number): string {
  const v = callView(o);
  const meta = [v.isFree ? `<b>${esc(v.fee)}</b>` : esc(v.fee), esc(v.compensation)].filter(Boolean).join(" · ");
  return `<article class="card${toggleClasses(o)}" style="box-shadow:4px 4px 0 ${accent(i)}">
<div><h3><a href="${esc(v.url)}" rel="nofollow noopener">${esc(v.title)}</a></h3><div class="where">${esc(v.where)}</div><p>${esc(v.summary)}</p></div>
<div class="side"><span class="when">${esc(v.deadline)}</span>${v.accepts ? `<div class="meta"><b>Accepts:</b> ${esc(v.accepts)}</div>` : ""}${meta ? `<div class="meta">${meta}</div>` : ""}</div></article>`;
}

export const cardList = (calls: Opportunity[], offset = 0) => `<div class="cards">${calls.map((o, i) => callCard(o, i + offset)).join("")}</div>`;

/** Question-and-answer list (home page FAQ). Native <details>, so it works without JavaScript. */
export const faqList = (items: { q: string; a: string }[]) =>
  `<section class="faq"><h2>Questions</h2>${items.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</section>`;

/** "Hi, I'm Ayushi": who's behind the list and why, with a photo (or a doodle until there is one). */
export function founderCard(cfg: SiteConfig): string {
  const f = theme.founder;
  const face = f.photo
    ? `<img class="face" src="${cfg.basePath}/assets/${esc(f.photo)}" alt="${esc(f.name)}, smiling on a mountain trail" width="96" height="96">`
    : `<span class="face" aria-hidden="true">${doodleSvg("smiley", { style: "width:46px;height:46px" })}</span>`;
  const contact = [
    `<a href="mailto:${esc(f.email)}?subject=${encodeURIComponent("Art Calls")}">Email me</a>`,
    theme.instagram ? igLink() : "",
  ].filter(Boolean).join(" · ");
  return `<aside class="about hi">
<div class="hi-head">${face}<h3>${esc(f.hello)}</h3></div>
<p>${esc(f.intro)}</p>
<p class="vision">${esc(f.line)} <span class="point" aria-hidden="true"></span></p>
<p class="small">Missing a call? ${contact}</p>
</aside>`;
}

