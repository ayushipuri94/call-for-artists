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

