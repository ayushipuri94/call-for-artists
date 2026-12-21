import { describe, expect, it } from "vitest";
import { accessEmail } from "./access";
import { businessMetrics, channelOf, healthMetrics, type StatsInput } from "./metrics";
import { statsPage } from "./page";

const now = new Date("2026-12-21T20:00:00Z");
const rows: StatsInput = {
  subscribers: [
    { region: "seattle", status: "active", createdAt: "2026-12-21T18:00:00Z", source: "" },
    { region: "vancouver", status: "unsubscribed", createdAt: "2026-11-01T00:00:00Z", source: "" },
  ],
  events: [
    { at: "2026-12-21T19:00:00Z", kind: "view", source: "chatgpt.com", session: "a", country: "US" },
    { at: "2026-12-21T19:00:01Z", kind: "view", source: "chatgpt.com", session: "a", country: "US" },
    { at: "2026-12-21T19:01:00Z", kind: "form_focus", source: "chatgpt.com", session: "a", country: "US" },
    { at: "2026-12-21T19:02:00Z", kind: "signup", source: "chatgpt.com", session: "a", country: "" },
    { at: "2026-12-20T10:00:00Z", kind: "view", source: "www.google.com", session: "b", country: "CA" },
    { at: "2026-12-20T10:00:00Z", kind: "view", source: "direct", session: "c", country: "" },
  ],
  calls: [
    { status: "open", deadline: "2027-01-10" },
    { status: "open", deadline: "2026-12-01" },
    { status: "removed", deadline: "2027-01-10" },
  ],
  sends: [],
  runs: [
    { at: "2026-12-14T14:00:00Z", job: "ingest", result: "ok", summary: "50 calls" },
    { at: "2026-12-14T17:00:00Z", job: "send", result: "FAILED", summary: "SES down" },
  ],
};

describe("stats", () => {
  it("sorts sources into plain buckets", () => {
    expect(channelOf("chatgpt.com")).toBe("AI assistants");
    expect(channelOf("gemini.google.com")).toBe("AI assistants");
    expect(channelOf("www.google.com")).toBe("Search engines");
    expect(channelOf("instagram")).toBe("Social media");
    expect(channelOf("direct")).toBe("Direct or hidden");
    expect(channelOf("artshub.com")).toBe("Other websites");
  });

  it("counts people once per tab and keeps only open, future calls", () => {
    const m = businessMetrics(rows, now);
    expect(m.active).toBe(1);
    expect(m.visitsAll).toBe(3);
    expect(m.openCalls).toBe(1);
    expect(m.funnel.map((f) => f.value)).toEqual([3, 1, 0, 1]);
    expect(m.channels[0]).toMatchObject({ value: 1 });
    expect(m.countries.at(-1)?.label).toBe("Not recorded");
  });

  it("reports the latest runs and failures", () => {
    const h = healthMetrics(rows, now);
    expect(h.lastIngest?.result).toBe("ok");
    expect(h.lastSend?.result).toBe("FAILED");
    expect(h.failures30d).toBe(1);
  });

  it("draws both sections, escaping sheet text", () => {
    const evil = { ...rows, runs: [{ at: "2026-12-14T14:00:00Z", job: "<b>x</b>", result: "ok", summary: "" }] };
    const html = statsPage({ siteUrl: "https://x.test/c", basePath: "/c", turnstileSiteKey: "" }, {
      business: businessMetrics(evil, now), health: healthMetrics(evil, now), traffic: null, workers: null, now, timezone: "America/Los_Angeles",
    });
    expect(html).toContain("Business metrics");
    expect(html).toContain("Service health");
    expect(html).toContain("noindex");
    expect(html).not.toContain("<b>x</b>");
  });

  it("lets nobody in until Access is set up, or without a valid token", async () => {
    const req = new Request("https://x.test/stats", { headers: { "cf-access-jwt-assertion": "a.b.c", "cf-access-authenticated-user-email": "me@x.test" } });
    expect(await accessEmail(req, { allowedEmails: ["me@x.test"] })).toBeNull();
    const fakeCerts = (async () => new Response(JSON.stringify({ keys: [] }))) as unknown as typeof fetch;
    expect(await accessEmail(req, { teamDomain: "t.cloudflareaccess.com", audience: "aud", allowedEmails: ["me@x.test"] }, fakeCerts)).toBeNull();
  });

  it("accepts a correctly signed token for the owner only", async () => {
    const { privateKey, publicKey } = (await crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"],
    )) as CryptoKeyPair;
    const jwk = { ...(await crypto.subtle.exportKey("jwk", publicKey)), kid: "k1" };
    const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
    const sign = async (email: string) => {
      const head = `${b64({ alg: "RS256", kid: "k1" })}.${b64({ aud: ["aud"], iss: "https://t2.cloudflareaccess.com", exp: Date.now() / 1000 + 600, email })}`;
      const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, new TextEncoder().encode(head)));
      return `${head}.${btoa(String.fromCharCode(...sig)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")}`;
    };
    const certs = (async () => new Response(JSON.stringify({ keys: [jwk] }))) as unknown as typeof fetch;
    const cfg = { teamDomain: "t2.cloudflareaccess.com", audience: "aud", allowedEmails: ["me@x.test"] };
    const req = async (email: string) => new Request("https://x.test/stats", { headers: { "cf-access-jwt-assertion": await sign(email) } });
    expect(await accessEmail(await req("me@x.test"), cfg, certs)).toBe("me@x.test");
    expect(await accessEmail(await req("someone@else.test"), cfg, certs)).toBeNull();
  });
});
