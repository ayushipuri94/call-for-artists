import { describe, expect, it } from "vitest";
import { cleanSource, parseTracked, trackerScript } from "./events";

describe("funnel analytics", () => {
  it("accepts only our own events", () => {
    expect(parseTracked({ kind: "view", page: "/seattle", source: "WWW.Instagram.com", session: "abc123def456" })).toEqual({
      kind: "view", page: "/seattle", source: "instagram.com", session: "abc123def456",
    });
    expect(parseTracked({ kind: "signup", page: "/", session: "abc123def456" })).toBeNull(); // signups come from the form, not beacons
    expect(parseTracked({ kind: "view", page: "/", session: "x" })).toBeNull();
    expect(parseTracked({ kind: "view", page: "javascript:alert(1)", session: "abc123def456" })).toBeNull();
    expect(parseTracked("nope")).toBeNull();
  });
  it("labels a missing source as direct", () => {
    expect(cleanSource("")).toBe("direct");
    expect(cleanSource("<script>")).toBe("script");
  });
  it("produces a script that reports views, box clicks and button clicks", () => {
    const s = trackerScript("/calls-for-artists/api/track");
    for (const k of ["view", "form_focus", "submit_click"]) expect(s).toContain(`"${k}"`);
    expect(s).toContain("sessionStorage");
    expect(s).not.toContain("cookie");
  });
});

import { withMetrics, AnalyticsEngineSink } from "./metrics-sink";

describe("metrics mirror", () => {
  it("copies events, runs and sends to Analytics Engine without emails", async () => {
    const points: { indexes?: string[]; blobs?: string[]; doubles?: number[] }[] = [];
    const sink = new AnalyticsEngineSink({ writeDataPoint: (p) => points.push(p) });
    const noop = async () => undefined;
    const base = { events: { record: noop }, runs: { record: noop }, sends: { record: noop, sentKeys: async () => new Set<string>() } } as never;
    const s = withMetrics(base, sink);
    await s.events.record("view", "t", { source: "chatgpt.com", session: "abc", country: "US", page: "/" });
    await s.runs.record("t", "send", false, "boom");
    await s.sends.record([{ issueId: "i1", email: "a@b.c", status: "sent", at: "t" }]);
    expect(points.map((p) => p.indexes?.[0])).toEqual(["view", "run", "email_sent"]);
    expect(points[0]!.blobs!.slice(0, 4)).toEqual(["view", "chatgpt.com", "AI assistants", "US"]);
    expect(points[1]!.doubles).toEqual([1, 0]);
    expect(JSON.stringify(points)).not.toContain("a@b.c");
  });
});
