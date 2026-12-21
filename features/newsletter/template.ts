/**
 * The weekly email, in the same look as the website: a white panel with a doodle strip above
 * and below, hand-lettered title, and cards with a coloured offset edge.
 * Colours and fonts come from shared/brand/theme.ts. The doodle strips are PNGs drawn by
 * `pnpm render:email-art` (email apps can't show live SVG) and served by the Worker at /assets.
 * Built with tables and inline styles so it holds up in Gmail, Apple Mail and Outlook.
 */
import { accent, theme } from "../../shared/brand/theme";
import type { Opportunity } from "../../shared/types/opportunity";

export interface EmailParts {
  subject: string;
  html: string;
  text: string;
}

export interface TemplateInput {
  issueId: string; // "2026-12-28-seattle"
  regionLabel: string; // "Seattle"
  regionPath: string; // "seattle"
  picks: Opportunity[];
  siteUrl: string; // "https://ayushidrawsablank.com/calls-for-artists"
  unsubscribeUrl: string;
  mailingAddress: string;
  /** Where the doodle PNGs live. Defaults to `${siteUrl}/assets`. */
  assetsUrl?: string;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** "2027-01-15" -> "Fri, Jan 15" (computed in UTC so it never shifts a day). */
export function prettyDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${DAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export const clickUrl = (siteUrl: string, callId: string, issueId: string) =>
  `${siteUrl}/go/${callId}?i=${encodeURIComponent(issueId)}`;

function feeLabel(o: Opportunity): string {
  if (o.isFree) return "Free to enter";
  return o.entry_fee ? `Entry fee: ${o.entry_fee}` : "";
}

const { colors: c, fonts: f } = theme;

/** A card with a 2px ink border and a coloured offset edge (the wrapper cell is the "shadow"). */
function card(o: Opportunity, i: number, t: TemplateInput): string {
  const where = [o.organization, o.city ?? (o.region === "remote" ? "Remote / online" : "")].filter(Boolean).join(" · ");
  const fee = feeLabel(o);
  const meta = [fee && o.isFree ? `<b style="color:${c.ink}">${esc(fee)}</b>` : esc(fee), o.compensation ? esc(o.compensation) : ""]
    .filter(Boolean)
    .join(" &nbsp;·&nbsp; ");
  return `
<tr><td style="padding:0 0 16px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:${accent(i)};border-radius:16px;padding:0 4px 4px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:2px solid ${c.ink};border-radius:14px"><tr><td style="padding:14px 16px">
      <span style="display:inline-block;background:${c.sun};border-radius:999px;padding:2px 10px;font:bold 12px ${f.body};color:${c.ink}">Deadline ${esc(prettyDate(o.deadline))}</span>
      <a href="${esc(clickUrl(t.siteUrl, o.id, t.issueId))}" style="display:block;margin:8px 0 2px;font:bold 18px/1.3 ${f.body};color:${c.ink};text-decoration:none">${esc(o.title)}</a>
      <div style="font:13px ${f.body};color:${c.soft}">${esc(where)}</div>
      <div style="font:15px/1.5 ${f.body};color:${c.ink};margin-top:8px">${esc(o.summary)}</div>
      ${meta ? `<div style="font:13px ${f.body};color:${c.soft};margin-top:8px">${meta}</div>` : ""}
    </td></tr></table>
  </td></tr></table>
</td></tr>`;
}

export function renderIssueEmail(t: TemplateInput): EmailParts {
  const n = t.picks.length;
  const subject = `${n} art calls in ${t.regionLabel} this week`;
  const seeAll = `${t.siteUrl}/${t.regionPath}`;
  const assets = t.assetsUrl ?? `${t.siteUrl}/assets`;
  const preheader = t.picks.slice(0, 3).map((p) => p.title).join(" · ");

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
<link href="${f.googleHref}" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${c.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.paper}"><tr><td align="center" style="padding:16px 12px 28px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
    <tr><td><img src="${esc(assets)}/email-top.png" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>
    <tr><td style="background:${c.ink};border-radius:24px;padding:0 6px 6px 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:2px solid ${c.ink};border-radius:22px"><tr><td style="padding:26px 24px 10px">
        <div style="font:14px ${f.body};color:${c.soft}">${esc(theme.brandName)}</div>
        <div style="font:bold 44px/1.05 ${f.hand};color:${c.ink};margin:8px 0 6px">${esc(theme.productName)}</div>
        <div style="width:150px;height:5px;background:${c.coral};border-radius:5px;margin:0 0 16px"></div>
        <div style="font:17px/1.5 ${f.body};color:${c.ink};margin:0 0 20px">This week's ${n} open calls for ${esc(t.regionLabel)} artists. Free-to-enter first, then soonest deadline.</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${t.picks.map((o, i) => card(o, i, t)).join("")}</table>
        <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:6px auto 22px"><tr><td style="background:${c.coral};border-radius:999px;padding:0 4px 4px 0">
          <a href="${esc(seeAll)}" style="display:inline-block;background:${c.ink};color:#ffffff;text-decoration:none;font:bold 16px ${f.body};padding:13px 24px;border-radius:999px">See all open calls in ${esc(t.regionLabel)}</a>
        </td></tr></table>
      </td></tr></table>
    </td></tr>
    <tr><td><img src="${esc(assets)}/email-bottom.png" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>
    <tr><td style="padding:4px 8px;font:12px/1.6 ${f.body};color:${c.soft}">
      You're getting this because you signed up at ${esc(t.siteUrl)}. Always check details and deadlines on the organizer's page before applying.<br>
      <a href="${esc(t.unsubscribeUrl)}" style="color:${c.soft}">Unsubscribe</a> &nbsp;·&nbsp; ${esc(t.mailingAddress)}
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    `${theme.productName} by ${theme.brandName}`,
    `This week's ${n} open calls for ${t.regionLabel} artists`,
    "",
    ...t.picks.flatMap((o) => [
      `${o.title} (deadline ${prettyDate(o.deadline)})`,
      [o.organization, o.city].filter(Boolean).join(", "),
      o.summary,
      [feeLabel(o), o.compensation ?? ""].filter(Boolean).join(" · "),
      clickUrl(t.siteUrl, o.id, t.issueId),
      "",
    ]),
    `See all open calls: ${seeAll}`,
    "",
    `Unsubscribe: ${t.unsubscribeUrl}`,
    t.mailingAddress,
  ]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n");

  return { subject, html, text };
}
