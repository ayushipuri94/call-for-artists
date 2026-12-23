/**
 * The website's routes, as a table. To add a page, add a route; nothing else changes.
 * Each handler gets the app (services), the request, the path params and a way to run work
 * after the response is sent.
 */
import { FAVICON_SVG } from "../../../shared/brand/icon";
import { PLACES, isRegion } from "../../../shared/config/regions";
import { schedule } from "../../../shared/config/schedule";
import { todayIn } from "../../../shared/dates";
import { aboutPage, categoryPage, landingPage, messagePage, regionPage, remotePage, robots, sitemap, unsubscribeConfirmPage } from "../../../features/archive/pages";
import { llmsTxt, placeMarkdown } from "../../../features/archive/geo";
import { cleanSource, parseTracked } from "../../../features/analytics/events";
import { handleSubscribe } from "../../../features/signup/handler";
import { unsubscribe } from "../../../features/unsubscribe/handler";
import emailBottom from "../assets/email-bottom.png";
import emailTop from "../assets/email-top.png";
import emailWallpaper from "../assets/email-wallpaper.png";
import ogImage from "../assets/og.png";
import ayushiPhoto from "../assets/ayushi.jpg";
import type { App } from "./container";

export interface Ctx {
  app: App;
  req: Request;
  url: URL;
  param: string;
  later: (p: Promise<unknown>) => void;
}

interface Route {
  method: "GET" | "POST" | "ANY";
  /** Matches the path (after the base path); returns the param, or null if no match. */
  match: (path: string) => string | null;
  handle: (c: Ctx) => Promise<Response> | Response;
}

const text = (body: string, type = "text/plain") =>
  new Response(body, { headers: { "content-type": `${type}; charset=utf-8`, "cache-control": "public, max-age=3600" } });

const exact = (p: string) => (path: string) => (path === p ? "" : null);
const prefix = (p: string) => (path: string) => (path.startsWith(p) ? path.slice(p.length) : null);

const html = (body: string, status = 200, cacheSeconds = 0) =>
  new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": cacheSeconds ? `public, max-age=${cacheSeconds}` : "no-store" },
  });
const asset = (body: ArrayBuffer | string, type: string) => new Response(body, { headers: { "content-type": type, "cache-control": "public, max-age=604800" } });

/** Images bundled into the Worker (drawn by `pnpm render:email-art`). */
const ASSETS: Record<string, ArrayBuffer> = { "email-top.png": emailTop, "email-bottom.png": emailBottom, "email-wallpaper.png": emailWallpaper, "og.png": ogImage, "ayushi.jpg": ayushiPhoto };

const today = () => todayIn(schedule.timezone);
const nowIso = () => new Date().toISOString();

export const ROUTES: Route[] = [
  { method: "GET", match: exact("/"), handle: ({ app, url }) => html(landingPage(app.site, url.searchParams.get("error") ?? undefined), 200, url.search ? 0 : 600) },
  { method: "GET", match: exact("/about"), handle: ({ app }) => html(aboutPage(app.site)) },
  { method: "GET", match: exact("/remote"), handle: async ({ app }) => html(remotePage(app.site, await app.storage.calls.all(), today()), 200, 600) },
  {
    method: "GET",
    match: (path) => (isRegion(path.slice(1)) ? path.slice(1) : null),
    handle: async ({ app, param }) => (isRegion(param) ? html(regionPage(app.site, param, await app.storage.calls.all(), today()), 200, 600) : notFound(app)),
  },
  {
    method: "GET",
    match: exact("/thanks"),
    handle: ({ app }) => html(messagePage(app.site, "You're in!", `<p class="lede">Your first email arrives next Monday morning. Meanwhile, <a href="${app.site.basePath}/">browse open calls</a>.</p>`)),
  },
  {
    method: "POST",
    match: exact("/api/subscribe"),
    handle: async ({ app, req, later }) => {
      const form = await req.clone().formData().catch(() => null);
      const res = await handleSubscribe(req, {
        store: app.storage.subscribers,
        verifyHuman: app.verifyHuman,
        now: nowIso,
        newToken: () => crypto.randomUUID(),
        basePath: app.site.basePath,
      });
      // Only a real signup lands on /thanks; form errors redirect back home with ?error=.
      if ((res.headers.get("location") ?? "").endsWith("/thanks"))
        later(
          app.storage.events.record("signup", nowIso(), {
            region: String(form?.get("region") ?? ""),
            source: cleanSource(form?.get("source")),
            session: String(form?.get("session") ?? "").slice(0, 32),
            page: "/",
            country: countryOf(req),
          }),
        );
      return res;
    },
  },
  {
    // Funnel beacons from the website (features/analytics). Always 204, so it reveals nothing.
    method: "POST",
    match: exact("/api/track"),
    handle: async ({ app, req, later }) => {
      const ev = parseTracked(await req.json().catch(() => null));
      if (ev) later(app.storage.events.record(ev.kind, nowIso(), { page: ev.page, source: ev.source, session: ev.session, country: countryOf(req) }));
      return new Response(null, { status: 204 });
    },
  },
  { method: "GET", match: exact("/unsubscribe"), handle: ({ app, url }) => html(unsubscribeConfirmPage(app.site, url.searchParams.get("token") ?? "")) },
  {
    method: "POST",
    match: exact("/unsubscribe"),
    handle: async ({ app, req, url, later }) => {
      const form = await req.formData().catch(() => new FormData());
      const token = url.searchParams.get("token") || String(form.get("token") ?? "");
      const ok = await unsubscribe(token, app.storage.subscribers);
      if (ok) later(app.storage.events.record("unsubscribe", nowIso()));
      return html(messagePage(app.site, ok ? "You're unsubscribed" : "Link not recognized", ok ? "<p>Sorry to see you go. You can sign up again any time.</p>" : "<p>Try the link in your latest email.</p>"));
    },
  },
  {
    // Email click tracking. Only ids in the Calls list redirect, so it can't be used as an open redirect.
    method: "GET",
    match: prefix("/go/"),
    handle: async ({ app, url, param, later }) => {
      const target = (await app.storage.calls.all()).find((c) => c.id === param)?.url;
      if (!target) return Response.redirect(`${app.site.siteUrl}/`, 302);
      later(app.storage.events.record("click", nowIso(), { callId: param, issueId: url.searchParams.get("i") ?? "" }));
      return Response.redirect(target, 302);
    },
  },
  {
    method: "GET",
    match: prefix("/assets/"),
    handle: ({ app, param }) => (ASSETS[param] ? asset(ASSETS[param]!, param.endsWith(".jpg") ? "image/jpeg" : "image/png") : notFound(app)),
  },
  { method: "GET", match: exact("/favicon.svg"), handle: () => asset(FAVICON_SVG, "image/svg+xml") },
  // Some browsers and crawlers ask for favicon.ico next to the page; give them the same icon instead of a 404.
  { method: "GET", match: exact("/favicon.ico"), handle: () => asset(FAVICON_SVG, "image/svg+xml") },
  {
    method: "GET",
    match: exact("/sitemap.xml"),
    handle: async ({ app }) => new Response(sitemap(app.site, today(), await app.storage.calls.all()), { headers: { "content-type": "application/xml" } }),
  },
  {
    // Browse-by pages, e.g. /seattle/grants. 404 when the category has too few open calls.
    method: "GET",
    match: (path) => {
      const [, place, slug, extra] = path.split("/");
      return place && slug && extra === undefined && (PLACES as readonly string[]).includes(place) ? `${place}/${slug}` : null;
    },
    handle: async ({ app, param }) => {
      const [place, slug] = param.split("/") as [(typeof PLACES)[number], string];
      const page = categoryPage(app.site, place, slug, await app.storage.calls.all(), today());
      // A page that's gone (renamed, or under 3 calls right now) sends people to the place's full list.
      return page ? html(page, 200, 600) : Response.redirect(`${app.site.siteUrl}/${place}`, 302);
    },
  },
  // GEO: plain-text copies for AI answer engines (see features/archive/geo.ts).
  { method: "GET", match: exact("/llms.txt"), handle: async ({ app }) => text(llmsTxt(app.site, await app.storage.calls.all(), today())) },
  {
    method: "GET",
    match: (path) => (path.endsWith(".md") && (PLACES as readonly string[]).includes(path.slice(1, -3)) ? path.slice(1, -3) : null),
    handle: async ({ app, param }) => text(placeMarkdown(app.site, param as (typeof PLACES)[number], await app.storage.calls.all(), today()), "text/markdown"),
  },
  { method: "GET", match: exact("/robots.txt"), handle: ({ app }) => new Response(robots(app.site), { headers: { "content-type": "text/plain" } }) },
];

export const notFound = (app: App) => html(messagePage(app.site, "Page not found", `<p><a href="${app.site.basePath}/">Go to Art Calls in your city!</a></p>`), 404);

/** Find the route for a request. */
export function route(method: string, path: string): { route: Route; param: string } | null {
  for (const r of ROUTES) {
    if (r.method !== "ANY" && r.method !== method) continue;
    const param = r.match(path);
    if (param !== null) return { route: r, param };
  }
  return null;
}

/** The visitor's two-letter country code from Cloudflare (no IP is kept), or "" when unknown. */
function countryOf(req: Request): string {
  const c = (req as Request & { cf?: { country?: unknown } }).cf?.country;
  return typeof c === "string" && /^[A-Z]{2}$/.test(c) ? c : "";
}
