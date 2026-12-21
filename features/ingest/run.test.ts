import { describe, expect, it } from "vitest";
import { FakeSheets } from "../../shared/sheets/fake";
import { markSent, pickIssue } from "../curate/pick";
import { CALLS_COLUMNS, fromCallRow } from "./calls-sheet";
import { runWeeklyIngest } from "./run";

const INBOX_HEADER = ["title", "organization", "url", "deadline", "region", "city", "summary", "eligibility", "entry_fee", "compensation", "type", "format", "mediums", "source", "found_at"];

const call = (n: number, over: Partial<Record<string, string>> = {}): string[] => {
  const r: Record<string, string> = {
    title: `Call number ${n}`,
    organization: `Org ${n}`,
    url: `https://org${n}.example/call`,
    deadline: "2027-03-01",
    region: "seattle",
    summary: `A visual art call number ${n} for local artists.`,
    entry_fee: n % 2 ? "0" : "25 USD",
    found_at: "2026-12-20",
    ...over,
  };
  return INBOX_HEADER.map((h) => r[h] ?? "");
};

const sheet = (inbox: string[][]) =>
  new FakeSheets({
    Inbox: [INBOX_HEADER, ...inbox],
    Calls: [[...CALLS_COLUMNS]],
    Rejects: [["rejected_at", "sheet_row", "reasons", ...INBOX_HEADER]],
    Sources: [["region", "kind", "name", "url"], ["seattle", "website", "Org 1", "https://org1.example"]],
  });

const calls = async (s: FakeSheets) => (await s.getValues("Calls!A2:V")).map(fromCallRow);

describe("weekly ingest", () => {
  it("moves good rows to Calls, bad rows to Rejects, and empties the Inbox", async () => {
    const s = sheet([call(1), call(2), call(3, { deadline: "2026-01-01" })]);
    const sum = await runWeeklyIngest(s, { today: "2026-12-21", now: "2026-12-21T14:00:00Z" });

    expect(sum).toMatchObject({ read: 3, added: 2, rejected: 1, updated: 0 });
    expect(await s.getValues("Inbox!A2:O")).toEqual([]);
    expect((await calls(s)).map((c) => c.title)).toEqual(["Call number 1", "Call number 2"]);
    expect((await calls(s))[0]?.found_at).toBe("2026-12-20");
    const rejects = await s.getValues("Rejects!A2:R");
    expect(rejects).toHaveLength(1);
    expect(rejects[0]?.[2]).toContain("has passed");
  });

  it("next Sunday: re-found calls are not duplicated, new ones are added", async () => {
    const s = sheet([call(1), call(2)]);
    await runWeeklyIngest(s, { today: "2026-12-21", now: "2026-12-21T14:00:00Z" });

    s.tabs.Inbox!.push(call(2, { found_at: "2026-12-27" }), call(4, { found_at: "2026-12-27" }));
    const sum = await runWeeklyIngest(s, { today: "2026-12-28", now: "2026-12-28T14:00:00Z" });

    expect(sum).toMatchObject({ added: 1, updated: 1 });
    const all = await calls(s);
    expect(all).toHaveLength(3);
    const two = all.find((c) => c.title === "Call number 2")!;
    expect(two.firstSeen).toBe("2026-12-21T14:00:00Z");
    expect(two.lastSeen).toBe("2026-12-28T14:00:00Z");
  });

  it("expires calls whose deadline has passed", async () => {
    const s = sheet([call(1, { deadline: "2027-01-02" })]);
    await runWeeklyIngest(s, { today: "2026-12-21", now: "2026-12-21T14:00:00Z" });
    const sum = await runWeeklyIngest(s, { today: "2027-01-04", now: "2027-01-04T14:00:00Z" });
    expect(sum.expired).toBe(1);
    expect((await calls(s))[0]?.status).toBe("expired");
  });

  it("dry run changes nothing", async () => {
    const s = sheet([call(1)]);
    await runWeeklyIngest(s, { today: "2026-12-21", now: "2026-12-21T14:00:00Z", dryRun: true });
    expect(await s.getValues("Inbox!A2:O")).toHaveLength(1);
    expect(await calls(s)).toHaveLength(0);
  });
});

describe("picking an issue", () => {
  it("sends top N, free first then soonest deadline; leftovers roll to next week", async () => {
    const rows = Array.from({ length: 15 }, (_, i) =>
      call(i + 1, { deadline: `2027-02-${String(10 + i).padStart(2, "0")}` }),
    );
    const s = sheet(rows);
    await runWeeklyIngest(s, { today: "2026-12-21", now: "2026-12-21T14:00:00Z" });
    let inventory = await calls(s);

    const week1 = pickIssue(inventory, "seattle", { sendDate: "2026-12-21", topN: 10, skipWindowDays: 3 });
    expect(week1.picks).toHaveLength(10);
    expect(week1.leftover).toBe(5);
    expect(week1.picks.slice(0, 8).every((p) => p.isFree)).toBe(true); // all 8 free calls lead
    inventory = markSent(inventory, week1);

    const week2 = pickIssue(inventory, "seattle", { sendDate: "2026-12-28", topN: 10, skipWindowDays: 3 });
    expect(week2.picks).toHaveLength(5);
    expect(week2.picks.some((p) => week1.picks.includes(p))).toBe(false);
  });

  it("skips calls closing within the skip window, and shares remote calls across regions", async () => {
    const s = sheet([call(1, { deadline: "2026-12-23" }), call(2, { region: "remote" })]);
    await runWeeklyIngest(s, { today: "2026-12-21", now: "2026-12-21T14:00:00Z" });
    let inv = await calls(s);
    const sea = pickIssue(inv, "seattle", { sendDate: "2026-12-21", topN: 10, skipWindowDays: 3 });
    expect(sea.picks.map((p) => p.title)).toEqual(["Call number 2"]);
    inv = markSent(inv, sea);
    const van = pickIssue(inv, "vancouver", { sendDate: "2026-12-21", topN: 10, skipWindowDays: 3 });
    expect(van.picks.map((p) => p.title)).toEqual(["Call number 2"]);
  });
});
