import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module
import worker from "./worker.js";

const kv = () => {
  const m = new Map<string, string>();
  return { m, get: async (k: string, t?: string) => (m.has(k) ? (t === "json" ? JSON.parse(m.get(k)!) : m.get(k)) : null), put: async (k: string, v: string) => void m.set(k, v) };
};
const post = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return new Request("https://ayushidrawsablank.com/calls-for-artists/api/subscribe", { method: "POST", body: f, headers: { "cf-connecting-ip": "1.2.3.4" } });
};

describe("front door signups", () => {
  it("saves a signup and sends the person to the thanks page", async () => {
    const SUBSCRIBERS = kv();
    const res = await worker.fetch(post({ email: " Ayu@Example.com ", region: "seattle", consent: "yes" }), { SUBSCRIBERS });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://ayushidrawsablank.com/calls-for-artists/thanks");
    const saved = JSON.parse(SUBSCRIBERS.m.get("ayu@example.com")!);
    expect(saved).toMatchObject({ email: "ayu@example.com", region: "seattle", status: "active", consent_ip: "1.2.3.4" });
    expect(saved.unsubscribe_token).toHaveLength(32);
  });

  it("keeps the token and first signup date when someone signs up again", async () => {
    const SUBSCRIBERS = kv();
    await worker.fetch(post({ email: "a@b.co", region: "seattle", consent: "yes" }), { SUBSCRIBERS });
    const first = JSON.parse(SUBSCRIBERS.m.get("a@b.co")!);
    await worker.fetch(post({ email: "a@b.co", region: "vancouver", consent: "yes" }), { SUBSCRIBERS });
    const again = JSON.parse(SUBSCRIBERS.m.get("a@b.co")!);
    expect(again).toMatchObject({ region: "vancouver", unsubscribe_token: first.unsubscribe_token, created_at: first.created_at });
  });

  it("rejects bad input and ignores bots", async () => {
    const SUBSCRIBERS = kv();
    const bad = await worker.fetch(post({ email: "nope", region: "seattle", consent: "yes" }), { SUBSCRIBERS });
    expect(bad.headers.get("location")).toContain("error=invalid-email");
    expect((await worker.fetch(post({ email: "a@b.co", region: "paris", consent: "yes" }), { SUBSCRIBERS })).headers.get("location")).toContain("invalid-region");
    expect((await worker.fetch(post({ email: "a@b.co", region: "seattle" }), { SUBSCRIBERS })).headers.get("location")).toContain("no-consent");
    await worker.fetch(post({ email: "bot@b.co", region: "seattle", consent: "yes", website: "spam" }), { SUBSCRIBERS });
    expect(SUBSCRIBERS.m.size).toBe(0);
  });
});

describe("front door hand-over", () => {
  it("forwards the site to the full Worker once it's bound", async () => {
    const FULL = { fetch: async (r: Request) => new Response(`full:${new URL(r.url).pathname}`) };
    const res = await worker.fetch(new Request("https://ayushidrawsablank.com/calls-for-artists/seattle"), { FULL });
    expect(await res.text()).toBe("full:/calls-for-artists/seattle");
  });
});

describe("front door addresses", () => {
  it("sends http and www to https on the plain domain, keeping the path", async () => {
    for (const u of ["http://ayushidrawsablank.com/calls-for-artists/seattle?x=1", "https://www.ayushidrawsablank.com/calls-for-artists/seattle?x=1"]) {
      const res = await worker.fetch(new Request(u), {});
      expect(res.status).toBe(301);
      expect(res.headers.get("location")).toBe("https://ayushidrawsablank.com/calls-for-artists/seattle?x=1");
    }
  });
});

describe("front door root paths", () => {
  it("sends the bare domain to the site, serves the favicon, and 404s everything else", async () => {
    const FULL = { fetch: async (r: Request) => new Response(`<svg>${new URL(r.url).pathname}</svg>`) };
    const home = await worker.fetch(new Request("https://ayushidrawsablank.com/"), { FULL });
    expect(home.status).toBe(302);
    const icon = await worker.fetch(new Request("https://ayushidrawsablank.com/favicon.ico"), { FULL });
    expect(icon.status).toBe(200);
    expect(icon.headers.get("content-type")).toBe("image/svg+xml");
    expect(await icon.text()).toBe("<svg>/calls-for-artists/favicon.svg</svg>");
    for (const junk of ["/.env", "/wp-admin", "/AGENTS.md", "/config.js"]) {
      expect((await worker.fetch(new Request(`https://ayushidrawsablank.com${junk}`), { FULL })).status).toBe(404);
    }
  });
});
