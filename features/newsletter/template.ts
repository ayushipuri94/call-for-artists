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

export function renderIssueEmail(t: TemplateInput): EmailParts {
  const n = t.picks.length;
  const subject = `${n} art calls in ${t.regionLabel} this week`;
  const seeAll = `${t.siteUrl}/${t.regionPath}`;

  const cards = t.picks
    .map((o) => {
      const where = [o.organization, o.city ?? (o.region === "remote" ? "Remote / online" : "")].filter(Boolean).join(" · ");
      const meta = [feeLabel(o), o.compensation ?? ""].filter(Boolean).map(esc).join(" &nbsp;·&nbsp; ");
      return `
      <tr><td style="padding:0 0 14px 0">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e8e1d6;border-radius:10px">
          <tr><td style="padding:16px 18px">
            <div style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#b5543c;font-weight:bold">Deadline ${esc(prettyDate(o.deadline))}</div>
            <a href="${esc(clickUrl(t.siteUrl, o.id, t.issueId))}" style="display:block;margin:4px 0 2px;font-size:18px;line-height:1.3;color:#1f1d1a;font-weight:bold;text-decoration:none">${esc(o.title)}</a>
            <div style="font-size:13px;color:#7a7168">${esc(where)}</div>
            <div style="font-size:15px;line-height:1.5;color:#3a3631;margin-top:8px">${esc(o.summary)}</div>
            ${meta ? `<div style="font-size:13px;color:#5d7a52;margin-top:8px">${meta}</div>` : ""}
          </td></tr>
        </table>
      </td></tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f6f1e9;font-family:Georgia,'Times New Roman',serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(t.picks.slice(0, 3).map((p) => p.title).join(" · "))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1e9"><tr><td align="center" style="padding:28px 14px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
    <tr><td style="padding:0 4px 18px">
      <div style="font-size:13px;color:#7a7168">Ayushi Draws a Blank</div>
      <div style="font-size:28px;line-height:1.2;color:#1f1d1a;font-weight:bold">Art Calls in your city!</div>
      <div style="font-size:15px;color:#3a3631;margin-top:6px">This week's ${n} open calls for ${esc(t.regionLabel)} artists, free-to-enter first, then soonest deadline.</div>
    </td></tr>
    ${cards}
    <tr><td align="center" style="padding:6px 0 22px">
      <a href="${esc(seeAll)}" style="display:inline-block;background:#1f1d1a;color:#ffffff;text-decoration:none;font-size:15px;padding:12px 20px;border-radius:999px">See all open calls in ${esc(t.regionLabel)}</a>
    </td></tr>
    <tr><td style="padding:0 4px;font-size:12px;line-height:1.6;color:#8a8178;font-family:Arial,sans-serif">
      You're getting this because you signed up at ${esc(t.siteUrl)}. Always check details and deadlines on the organizer's page before applying.<br>
      <a href="${esc(t.unsubscribeUrl)}" style="color:#8a8178">Unsubscribe</a> &nbsp;·&nbsp; ${esc(t.mailingAddress)}
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    `Art Calls in your city! by Ayushi Draws a Blank`,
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
