/**
 * Cloudflare Worker entry point. Thin on purpose: build the app, then either route a web request
 * or run the Monday jobs. Pages, jobs and storage live in features/ and shared/.
 */
import { writeDailySnapshot } from "../../../features/analytics/snapshot";
import { schedule } from "../../../shared/config/schedule";
import { todayIn } from "../../../shared/dates";
import { buildApp } from "./container";
import type { Env } from "./env";
import { notFound, route } from "./routes";
import { jobsDue, runJob } from "./scheduler";

/** Daily totals for Cloudflare's charts (must match wrangler.toml). */
const DAILY_SNAPSHOT_CRON = "45 15 * * *";

export type { Env } from "./env";

/** "/base" -> "/base/", "/base/Seattle/" -> "/base/seattle". The home page keeps its slash; other pages have none. */
export function canonicalPath(pathname: string, base: string): string {
  if (pathname === base) return `${base}/`;
  const rest = pathname.slice(base.length);
  if (rest === "/") return pathname;
  return base + rest.replace(/\/+$/, "").toLowerCase();
}

const headless = (res: Response, isHead: boolean) => (isHead ? new Response(null, res) : res);

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const app = buildApp(env);
    const url = new URL(req.url);
    const base = app.site.basePath;
    if (base && !url.pathname.startsWith(base)) return new Response("Not found", { status: 404 });
    // One address per page, so search engines never see duplicates.
    const canonical = canonicalPath(url.pathname, base);
    if (canonical !== url.pathname && (req.method === "GET" || req.method === "HEAD"))
      return Response.redirect(`${url.origin}${canonical}${url.search}`, 301);
    const path = url.pathname.slice(base.length) || "/";
    // HEAD is GET without the body (link checkers and some crawlers use it).
    const isHead = req.method === "HEAD";
    const found = route(isHead ? "GET" : req.method, path);
    if (!found) return headless(notFound(app), isHead);
    try {
      const res = await found.route.handle({ app, req, url, param: found.param, later: (p) => ctx.waitUntil(p.catch(console.error)) });
      return headless(res, isHead);
    } catch (err) {
      console.error(JSON.stringify({ event: "request_failed", method: req.method, path: url.pathname, error: String((err as Error)?.stack ?? err).slice(0, 2000) }));
      return new Response("Something went wrong. Please try again in a minute.", { status: 500 });
    }
  },

  async scheduled(c: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    if (c.cron === DAILY_SNAPSHOT_CRON) {
      const app = buildApp(env);
      ctx.waitUntil(writeDailySnapshot({ subscribers: app.storage.subscribers, calls: app.storage.calls, sink: app.metrics, today: todayIn(schedule.timezone) }));
      return;
    }
    const due = jobsDue(new Date());
    if (!due.length) return;
    const app = buildApp(env);
    for (const job of due) ctx.waitUntil(runJob(app, job));
  },
} satisfies ExportedHandler<Env>;
