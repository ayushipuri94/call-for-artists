/**
 * Cloudflare Worker entry point. Thin on purpose: build the app, then either route a web request
 * or run the Monday jobs. Pages, jobs and storage live in features/ and shared/.
 */
import { buildApp } from "./container";
import type { Env } from "./env";
import { notFound, route } from "./routes";
import { jobsDue, runJob } from "./scheduler";

export type { Env } from "./env";

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const app = buildApp(env);
    const url = new URL(req.url);
    const base = app.site.basePath;
    if (base && !url.pathname.startsWith(base)) return new Response("Not found", { status: 404 });
    const path = url.pathname.slice(base.length) || "/";
    const found = route(req.method, path);
    if (!found) return notFound(app);
    try {
      return await found.route.handle({ app, req, url, param: found.param, later: (p) => ctx.waitUntil(p.catch(console.error)) });
    } catch (err) {
      console.error(err);
      return new Response("Something went wrong. Please try again in a minute.", { status: 500 });
    }
  },

  async scheduled(_c: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const due = jobsDue(new Date());
    if (!due.length) return;
    const app = buildApp(env);
    for (const job of due) ctx.waitUntil(runJob(app, job));
  },
} satisfies ExportedHandler<Env>;
