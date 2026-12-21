import { describe, expect, it } from "vitest";
import { ingest, type IngestContext } from "./ingest";
import { cleanUrl, isFreeEntry } from "./normalize";

const ctx = (over: Partial<IngestContext> = {}): IngestContext => ({
  today: "2026-12-21",
  knownHosts: ["4culture.org"],
  existing: [],
  now: "2026-12-21T14:00:00Z",
  ...over,
});

const good = {
  title: "2027 Public Art Roster",
  organization: "4Culture",
  url: "https://www.4culture.org/roster/?utm_source=ig",
  deadline: "2027-02-14",
  region: "Seattle",
  summary: "Join the roster for public art commissions across King County.",
  entry_fee: "0",
  city: "",
};

describe("normalize", () => {
  it("cleans tracking params, www and trailing slash", () => {
    expect(cleanUrl("https://WWW.Example.org/call/?utm_source=x&b=2&a=1#top")).toBe(
      "https://example.org/call?a=1&b=2",
    );
  });
  it("normalizes dates Sheets rewrote", async () => {
    const { normalizeDate } = await import("./normalize");
    expect(normalizeDate("46376")).toBe("2026-12-20");
    expect(normalizeDate("2/14/2027")).toBe("2027-02-14");
    expect(normalizeDate("2027-02-14")).toBe("2027-02-14");
    expect(normalizeDate("Feb 14")).toBe("Feb 14");
  });
  it("reads entry fees", () => {
    expect(isFreeEntry("0")).toBe(true);
    expect(isFreeEntry("Free")).toBe(true);
    expect(isFreeEntry("$0.00")).toBe(true);
    expect(isFreeEntry("35 USD")).toBe(false);
    expect(isFreeEntry(undefined)).toBe(false);
  });
});

describe("ingest", () => {
  it("accepts a good row, cleaning region case and blanks", async () => {
    const r = await ingest([good], ctx());
    expect(r.rejected).toEqual([]);
    expect(r.inserts).toHaveLength(1);
    expect(r.inserts[0]).toMatchObject({ region: "seattle", isFree: true, url: "https://4culture.org/roster" });
    expect(r.inserts[0]?.city).toBeUndefined();
  });

  it("rejects missing fields, bad dates and past deadlines with row numbers", async () => {
    const r = await ingest(
      [
        { ...good, title: "" },
        { ...good, deadline: "2027-02-30" },
        { ...good, deadline: "2026-12-01" },
        { ...good, deadline: "Feb 14" },
      ],
      ctx(),
    );
    expect(r.inserts).toHaveLength(0);
    expect(r.rejected.map((x) => x.rowNumber)).toEqual([2, 3, 4, 5]);
    expect(r.rejected[2]?.reasons[0]).toContain("has passed");
  });

  it("flags hosts not on the source list but keeps them", async () => {
    const r = await ingest([{ ...good, url: "https://randomblog.example/call" }], ctx());
    expect(r.inserts).toHaveLength(1);
    expect(r.warnings[0]?.message).toContain("not on the source list");
  });

  it("flags a city outside its region", async () => {
    const r = await ingest([{ ...good, city: "Kelowna", region: "vancouver" }], ctx({ regionAreas: { vancouver: ["Vancouver", "Burnaby"] } }));
    expect(r.inserts).toHaveLength(1);
    expect(r.warnings.some((w) => w.message.includes("outside the vancouver area"))).toBe(true);
  });

  it("dedups within a batch and against stored calls", async () => {
    const first = await ingest([good], ctx());
    const stored = first.inserts;
    const again = await ingest(
      [
        { ...good, url: "https://4culture.org/roster" }, // same URL, cleaned
        { ...good, url: "https://callforentry.org/x/123", title: "2027 public-art roster!" }, // same call elsewhere
      ],
      ctx({ existing: stored, now: "2026-12-28T14:00:00Z" }),
    );
    expect(again.inserts).toHaveLength(0);
    expect(again.updates).toHaveLength(2);
    expect(again.updates[0]?.lastSeen).toBe("2026-12-28T14:00:00Z");

    const batch = await ingest([good, good], ctx());
    expect(batch.inserts).toHaveLength(1);
    expect(batch.warnings.some((w) => w.message.includes("duplicate"))).toBe(true);
  });

  it("keeps several calls listed on one page, but still matches a reworded title for the same call", async () => {
    const page = "https://4culture.org/news";
    const first = await ingest(
      [
        { ...good, url: page, title: "Lynchian", deadline: "2027-01-31" },
        { ...good, url: page, title: "I See Red", deadline: "2027-04-30" },
        { ...good, url: page, title: "Lynchian!", deadline: "2027-01-31" }, // same call, reworded
      ],
      ctx(),
    );
    expect(first.inserts.map((o) => o.title)).toEqual(["Lynchian", "I See Red"]);
    const again = await ingest(
      [{ ...good, url: page, title: "I See Red", deadline: "2027-04-30" }],
      ctx({ existing: first.inserts, now: "2026-12-28T14:00:00Z" }),
    );
    expect(again.inserts).toHaveLength(0);
    expect(again.updates).toHaveLength(1);
  });
});
