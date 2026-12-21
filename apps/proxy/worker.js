// Temporary front door for ayushidrawsablank.com until the full Worker (apps/worker) is deployed.
// Serves the GitHub Pages build at /calls-for-artists and sends the bare domain there.
const BASE = "/calls-for-artists";
const ORIGIN = "https://ayushipuri94.github.io/call-for-artists";
const ROOT_FILES = ["/robots.txt", "/llms.txt"];

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === BASE) return Response.redirect(`${url.origin}${BASE}/`, 302);
    if (ROOT_FILES.includes(url.pathname)) return fetch(ORIGIN + url.pathname); // crawlers and AI engines look for these at the root
    if (!url.pathname.startsWith(`${BASE}/`)) return Response.redirect(`${url.origin}${BASE}/`, 302);
    const res = await fetch(ORIGIN + url.pathname.slice(BASE.length) + url.search, { cf: { cacheTtl: 300, cacheEverything: true } });
    const out = new Response(res.body, res);
    out.headers.delete("x-github-request-id");
    return out;
  },
};
