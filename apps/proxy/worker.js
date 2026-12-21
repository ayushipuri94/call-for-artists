// Front door for ayushidrawsablank.com until the full Worker (apps/worker) is deployed.
//  - serves the GitHub Pages build at /calls-for-artists, sends the bare domain there (302: the root may get its own page later)
//  - answers 404 for anything else at the root, except robots.txt, llms.txt and the favicon
//  - hands the site to the full Worker (FULL binding) once it's deployed
//  - until then, saves email signups to Cloudflare KV (binding SUBSCRIBERS), one entry per email,
//    with the same fields as the Sheet's Subscribers tab, so they can be copied over as is.
const BASE = "/calls-for-artists";
const ORIGIN = "https://ayushipuri94.github.io/call-for-artists";
const ROOT_FILES = ["/robots.txt", "/llms.txt"]; // crawlers and AI engines look for these at the root
const FAVICONS = ["/favicon.ico", "/favicon.png", "/apple-touch-icon.png"];
const CITIES = ["seattle", "vancouver"]; // keep in step with shared/config/regions.ts
const FORM_TEXT_VERSION = "2026-12-v1"; // keep in step with features/signup/handler.ts
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // One address for everything: https, no www.
    if (url.protocol === "http:" || url.hostname.startsWith("www.")) {
      url.protocol = "https:";
      url.hostname = url.hostname.replace(/^www\./, "");
      return Response.redirect(url.toString(), 301);
    }
    // Once the full Worker is live, CI adds a FULL service binding and it serves the whole site.
    if (env.FULL && (url.pathname === BASE || url.pathname.startsWith(`${BASE}/`))) return env.FULL.fetch(request);
    if (url.pathname === `${BASE}/api/subscribe` && request.method === "POST") return subscribe(request, env, url);
    if (url.pathname === "/" || url.pathname === BASE) return Response.redirect(`${url.origin}${BASE}/`, 302);
    if (ROOT_FILES.includes(url.pathname)) return fetch(ORIGIN + url.pathname);
    // Browsers ask for /favicon.ico on every site: serve the icon instead of a redirect.
    if (FAVICONS.includes(url.pathname) && env.FULL) {
      const icon = await env.FULL.fetch(new Request(`${url.origin}${BASE}/favicon.svg`));
      return new Response(icon.body, { status: icon.status, headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=604800" } });
    }
    // Anything else outside the site (mostly bots probing for /.env, /wp-admin, /config.js) is a plain 404,
    // not a redirect to the home page, so search engines don't see "soft 404s" and the stats stay honest.
    if (!url.pathname.startsWith(`${BASE}/`)) {
      console.log(JSON.stringify({ event: "not_found", path: url.pathname.slice(0, 200), ua: (request.headers.get("user-agent") || "").slice(0, 120) }));
      return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
    }
    const res = await fetch(ORIGIN + url.pathname.slice(BASE.length) + url.search, { cf: { cacheTtl: 300, cacheEverything: true } });
    const out = new Response(res.body, res);
    out.headers.delete("x-github-request-id");
    return out;
  },
};

export async function subscribe(request, env, url) {
  const go = (path) => Response.redirect(`${url.origin}${BASE}${path}`, 303);
  const form = await request.formData().catch(() => new FormData());
  if (form.get("website")) return go("/thanks"); // honeypot: bots fill the hidden field
  const email = String(form.get("email") || "").trim().toLowerCase();
  const region = String(form.get("region") || "");
  if (!EMAIL.test(email) || email.length > 254) return go("/?error=invalid-email");
  if (!CITIES.includes(region)) return go("/?error=invalid-region");
  if (!form.get("consent")) return go("/?error=no-consent");

  const prev = await env.SUBSCRIBERS.get(email, "json");
  const now = new Date().toISOString();
  const sub = {
    email,
    region,
    status: "active",
    consent_at: now,
    consent_ip: request.headers.get("cf-connecting-ip") || "",
    form_text_version: FORM_TEXT_VERSION,
    unsubscribe_token: prev?.unsubscribe_token || crypto.randomUUID().replace(/-/g, ""),
    created_at: prev?.created_at || now,
  };
  await env.SUBSCRIBERS.put(email, JSON.stringify(sub), { metadata: { region, created_at: sub.created_at } });
  return go("/thanks");
}
