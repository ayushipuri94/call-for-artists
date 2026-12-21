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
