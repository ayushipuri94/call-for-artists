/**
 * One Cloudflare Worker runs everything:
 *   - the website (landing, region pages, signup, unsubscribe, click tracking, sitemap)
 *   - Monday 6 am Pacific: ingest (Inbox -> Calls)
 *   - Monday 9 am Pacific: send the newsletter
 */
import { REGION_AREAS } from "../../../shared/config/regions";
import { schedule } from "../../../shared/config/schedule";
import { GoogleSheetsClient } from "../../../shared/sheets/client";
import { logEvent, resolveClick } from "../../../features/analytics/events";
import {
  closingSoon, landingPage, messagePage, regionPage, robots, sitemap, unsubscribeConfirmPage, type SiteConfig,
} from "../../../features/archive/pages";
import type { Region } from "../../../features/curate/pick";
import { fromCallRow } from "../../../features/ingest/calls-sheet";
import { runWeeklyIngest } from "../../../features/ingest/run";
import { recordRun } from "../../../features/monitoring/report";
import { SesMailer } from "../../../features/newsletter/mailer";
import { runWeeklySend } from "../../../features/newsletter/send";
import { handleSubscribe, turnstileVerifier } from "../../../features/signup/handler";
import { SheetSubscriberStore } from "../../../features/signup/store";
import { unsubscribe } from "../../../features/unsubscribe/handler";
import emailBottom from "../assets/email-bottom.png";
import emailTop from "../assets/email-top.png";

/** Doodle images used in the newsletter (drawn by `pnpm render:email-art`). */
const ASSETS: Record<string, ArrayBuffer> = { "email-top.png": emailTop, "email-bottom.png": emailBottom };

export interface Env {
  SHEET_ID: string;
  GOOGLE_SERVICE_ACCOUNT: string; // secret: the JSON key
  SITE_URL: string; // https://ayushidrawsablank.com/calls-for-artists
  BASE_PATH: string; // /calls-for-artists ("" if on its own domain)
  TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET: string; // secret
  ANALYTICS_TOKEN?: string;
  AWS_ACCESS_KEY_ID: string; // secret
  AWS_SECRET_ACCESS_KEY: string; // secret
  AWS_REGION: string; // us-west-2
  MAIL_FROM: string; // "Art Calls in your city! <calls@ayushidrawsablank.com>"
  MAILING_ADDRESS: string; // required in every email by CAN-SPAM
  OWNER_EMAIL: string; // where alerts go
  SES_CONFIGURATION_SET?: string;
}

const services = (env: Env) => {
  const sheets = new GoogleSheetsClient(env.SHEET_ID, JSON.parse(env.GOOGLE_SERVICE_ACCOUNT));
  return {
    sheets,
    store: new SheetSubscriberStore(sheets),
    mailer: new SesMailer({
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      region: env.AWS_REGION,
      from: env.MAIL_FROM,
      ...(env.SES_CONFIGURATION_SET ? { configurationSet: env.SES_CONFIGURATION_SET } : {}),
    }),
  };
};

const site = (env: Env): SiteConfig => ({
  siteUrl: env.SITE_URL.replace(/\/$/, ""),
  basePath: env.BASE_PATH.replace(/\/$/, ""),
  turnstileSiteKey: env.TURNSTILE_SITE_KEY,
  ...(env.ANALYTICS_TOKEN ? { analyticsToken: env.ANALYTICS_TOKEN } : {}),
});

/** Date and hour in Pacific time, so 9 am stays 9 am across daylight saving. */
export function pacificNow(d = new Date()): { date: string; hour: number; weekday: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: schedule.timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false, weekday: "long" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24, weekday: String(parts.weekday).toLowerCase() };
}

const html = (body: string, status = 200, cacheSeconds = 0) =>
  new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", ...(cacheSeconds ? { "cache-control": `public, max-age=${cacheSeconds}` } : { "cache-control": "no-store" }) },
  });

async function loadCalls(env: Env) {
  return (await services(env).sheets.getValues("Calls!A2:V")).filter((r) => r[0]).map(fromCallRow);
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const cfg = site(env);
    const url = new URL(req.url);
    if (cfg.basePath && !url.pathname.startsWith(cfg.basePath)) return new Response("Not found", { status: 404 });
    const path = url.pathname.slice(cfg.basePath.length) || "/";
    const { date: today } = pacificNow();
    const now = new Date().toISOString();

    try {
      if (req.method === "GET" && (path === "/" || path === "")) {
        const calls = await loadCalls(env);
        const count = (r: Region) => calls.filter((c) => c.status === "open" && c.deadline >= today && (c.region === r || c.region === "remote")).length;
        return html(landingPage(cfg, { seattle: count("seattle"), vancouver: count("vancouver") }, url.searchParams.get("error") ?? undefined, closingSoon(calls, today)), 200, url.search ? 0 : 600);
      }
      if (req.method === "GET" && (path === "/seattle" || path === "/vancouver")) {
        return html(regionPage(cfg, path.slice(1) as Region, await loadCalls(env), today), 200, 600);
      }
      if (req.method === "GET" && path === "/thanks") {
        return html(messagePage(cfg, "You're in!", `<p class="lede">Your first email arrives next Monday morning. Meanwhile, <a href="${cfg.basePath}/">browse open calls</a>.</p>`));
      }
      if (req.method === "POST" && path === "/api/subscribe") {
        const { sheets, store } = services(env);
        const res = await handleSubscribe(req, {
          store,
          verifyHuman: turnstileVerifier(env.TURNSTILE_SECRET),
          now: () => now,
          newToken: () => crypto.randomUUID(),
          basePath: cfg.basePath,
        });
        if (res.status < 400) ctx.waitUntil(logEvent(sheets, "signup", now, {}));
        return res;
      }
      if (path === "/unsubscribe") {
        const token = url.searchParams.get("token") ?? "";
        if (req.method === "GET") return html(unsubscribeConfirmPage(cfg, token));
        const form = await req.formData().catch(() => new FormData());
        const ok = await unsubscribe(token || String(form.get("token") ?? ""), services(env).store);
        if (ok) ctx.waitUntil(logEvent(services(env).sheets, "unsubscribe", now, {}));
        return html(messagePage(cfg, ok ? "You're unsubscribed" : "Link not recognized", ok ? "<p>Sorry to see you go. You can sign up again any time.</p>" : "<p>Try the link in your latest email.</p>"));
      }
      if (req.method === "GET" && path.startsWith("/go/")) {
        const id = path.slice(4);
        const target = resolveClick(await loadCalls(env), id);
        if (!target) return Response.redirect(`${cfg.siteUrl}/`, 302);
        ctx.waitUntil(logEvent(services(env).sheets, "click", now, { callId: id, issueId: url.searchParams.get("i") ?? "" }));
        return Response.redirect(target, 302);
      }
      if (req.method === "GET" && path.startsWith("/assets/")) {
        const file = ASSETS[path.slice(8)];
        if (file) return new Response(file, { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } });
      }
      if (path === "/sitemap.xml") return new Response(sitemap(cfg, today), { headers: { "content-type": "application/xml" } });
      if (path === "/robots.txt") return new Response(robots(cfg), { headers: { "content-type": "text/plain" } });
      return html(messagePage(cfg, "Page not found", `<p><a href="${cfg.basePath}/">Go to Art Calls in your city!</a></p>`), 404);
    } catch (err) {
      console.error(err);
      return html(messagePage(cfg, "Something went wrong", "<p>Please try again in a minute.</p>"), 500);
    }
  },

  /** Cron fires at both possible UTC hours for 6 am and 9 am Pacific; this picks the right one. */
  async scheduled(_c: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const { date, hour, weekday } = pacificNow();
    if (weekday !== schedule.send.day) return;
    const ingestHour = Number(schedule.ingest.time.slice(0, 2));
    const sendHour = Number(schedule.send.time.slice(0, 2));
    const { sheets, store, mailer } = services(env);
    const now = new Date().toISOString();
    const monitor = { sheets, mailer, ownerEmail: env.OWNER_EMAIL, now };

    if (hour === ingestHour) {
      ctx.waitUntil(
        runWeeklyIngest(sheets, { today: date, now, regionAreas: REGION_AREAS })
          .then((s) =>
            recordRun(monitor, {
              job: "ingest",
              ok: true,
              alert: s.read === 0,
              summary: `${s.read === 0 ? "Inbox was EMPTY. Did Muse run on Sunday?\n" : ""}Read ${s.read}, added ${s.added}, known ${s.updated}, rejected ${s.rejected}, expired ${s.expired}. Open calls: ${s.totalOpen}.`,
            }),
          )
          .catch((e) => recordRun(monitor, { job: "ingest", ok: false, summary: String(e?.stack ?? e) })),
      );
    }
    if (hour === sendHour) {
      ctx.waitUntil(
        runWeeklySend(sheets, store, mailer, {
          sendDate: date,
          siteUrl: site(env).siteUrl,
          mailingAddress: env.MAILING_ADDRESS,
          now: () => new Date().toISOString(),
          pauseMs: 100,
        })
          .then((reports) =>
            recordRun(monitor, {
              job: "send",
              ok: reports.every((r) => r.failed.length === 0),
              alert: true,
              summary: reports
                .map((r) => `${r.issue.id}: ${r.issue.picks.length} calls to ${r.sent} subscribers (${r.skipped} already sent, ${r.failed.length} failed); ${r.issue.leftover} left for later`)
                .join("\n"),
            }),
          )
          .catch((e) => recordRun(monitor, { job: "send", ok: false, summary: String(e?.stack ?? e) })),
      );
    }
  },
} satisfies ExportedHandler<Env>;
