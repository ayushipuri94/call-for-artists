import { describe, expect, it } from "vitest";
import { route } from "./routes";
import { jobsDue } from "./scheduler";

describe("routes", () => {
  it("maps paths to the right handler", () => {
    expect(route("GET", "/")?.param).toBe("");
    expect(route("GET", "/seattle")?.param).toBe("seattle");
    expect(route("GET", "/remote")).not.toBeNull();
    expect(route("GET", "/tokyo")).toBeNull();
    expect(route("GET", "/go/abc123")?.param).toBe("abc123");
    expect(route("POST", "/api/subscribe")).not.toBeNull();
    expect(route("GET", "/api/subscribe")).toBeNull();
  });
});

describe("scheduler", () => {
  it("runs ingest at 6 am and send at 9 am Pacific, in winter and summer", () => {
    expect(jobsDue(new Date("2026-12-21T14:00:00Z"))).toEqual(["ingest"]); // Mon 6 am PST
    expect(jobsDue(new Date("2026-12-21T17:00:00Z"))).toEqual(["send"]); // Mon 9 am PST
    expect(jobsDue(new Date("2026-12-21T16:00:00Z"))).toEqual([]); // 8 am PST: the summer-time trigger, skipped
    expect(jobsDue(new Date("2027-07-05T16:00:00Z"))).toEqual(["send"]); // Mon 9 am PDT
    expect(jobsDue(new Date("2026-12-22T17:00:00Z"))).toEqual([]); // Tuesday
  });
});

describe("funnel events", () => {
  const fakeApp = () => {
    const events: { kind: string; d: Record<string, string> }[] = [];
    const subs = new Map<string, any>();
    const app: any = {
      site: { siteUrl: "https://x.test/calls", basePath: "/calls", turnstileSiteKey: "" },
      verifyHuman: async () => true,
      storage: {
        events: { record: async (kind: string, _at: string, d = {}) => void events.push({ kind, d }) },
        subscribers: { findByEmail: async (e: string) => subs.get(e) ?? null, save: async (s: any) => void subs.set(s.email, s) },
      },
    };
    return { app, events, subs };
  };
  const run = async (app: any, method: "POST", path: string, body: BodyInit, headers: Record<string, string> = {}) => {
    const later: Promise<unknown>[] = [];
    const m = route(method, path)!;
    const req = new Request(`https://x.test/calls${path}`, { method, body, headers });
    const res = await m.route.handle({ app, req, url: new URL(req.url), param: m.param, later: (p) => void later.push(p) });
    await Promise.all(later);
    return res;
  };
  const form = (f: Record<string, string>) => {
    const d = new FormData();
    for (const [k, v] of Object.entries(f)) d.set(k, v);
    return d;
  };

  it("records website beacons and ignores junk", async () => {
    const { app, events } = fakeApp();
    expect((await run(app, "POST", "/api/track", JSON.stringify({ kind: "form_focus", page: "/", source: "instagram.com", session: "abc123def456" }))).status).toBe(204);
    expect((await run(app, "POST", "/api/track", "garbage")).status).toBe(204);
    expect(events).toEqual([{ kind: "form_focus", d: { page: "/", source: "instagram.com", session: "abc123def456", country: "" } }]);
  });

  it("counts a signup only when it succeeds, tagged with its source", async () => {
    const { app, events, subs } = fakeApp();
    await run(app, "POST", "/api/subscribe", form({ email: "nope", region: "seattle", consent: "yes" }));
    expect(events).toEqual([]);
    await run(app, "POST", "/api/subscribe", form({ email: "a@b.co", region: "seattle", consent: "yes", source: "instagram.com", session: "abc123def456" }));
    expect(events).toEqual([{ kind: "signup", d: { region: "seattle", source: "instagram.com", session: "abc123def456", page: "/", country: "" } }]);
    expect(subs.get("a@b.co").source).toBe("instagram.com");
  });
});

describe("canonical addresses", async () => {
  const { canonicalPath } = await import("./index");
  it("gives every page exactly one address", () => {
    expect(canonicalPath("/calls-for-artists", "/calls-for-artists")).toBe("/calls-for-artists/");
    expect(canonicalPath("/calls-for-artists/", "/calls-for-artists")).toBe("/calls-for-artists/");
    expect(canonicalPath("/calls-for-artists/seattle/", "/calls-for-artists")).toBe("/calls-for-artists/seattle");
    expect(canonicalPath("/calls-for-artists/Seattle", "/calls-for-artists")).toBe("/calls-for-artists/seattle");
    expect(canonicalPath("/calls-for-artists/seattle", "/calls-for-artists")).toBe("/calls-for-artists/seattle");
  });
});

describe("browse-by routes", () => {
  it("matches /place/slug only", () => {
    expect(route("GET", "/seattle/grants")?.param).toBe("seattle/grants");
    expect(route("GET", "/tokyo/grants")).toBeNull();
    expect(route("GET", "/seattle/grants/x")).toBeNull();
  });
});
