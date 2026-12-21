import { describe, expect, it } from "vitest";
import { inboxRow, memoryStorage } from "../../shared/storage/testing";
import { markSent, pickIssue } from "../curate/pick";
import { WeeklyIngest } from "./weekly-ingest";

const call = (n: number, over: Record<string, string> = {}) =>
  inboxRow({
    title: `Call number ${n}`, organization: `Org ${n}`, url: `https://org${n}.example/call`, deadline: "2027-03-01",
    region: "seattle", summary: `A visual art call number ${n} for local artists.`, entry_fee: n % 2 ? "0" : "25 USD", found_at: "2026-12-20", ...over,
  });

const world = (inbox: string[][]) => {
  const w = memoryStorage({ inbox, sources: [["seattle", "website", "Org 1", "https://org1.example"]] });
  return { ...w, job: new WeeklyIngest(w.storage) };
};
const day1 = { today: "2026-12-21", now: "2026-12-21T14:00:00Z" };

describe("weekly ingest", () => {
  it("moves good rows to Calls, bad rows to Rejects, and empties the Inbox", async () => {
    const w = world([call(1), call(2), call(3, { deadline: "2026-01-01" })]);
    const sum = await w.job.run(day1);

    expect(sum).toMatchObject({ read: 3, added: 2, rejected: 1, updated: 0 });
    expect(await w.storage.inbox.read()).toEqual([]);
    const calls = await w.storage.calls.all();
    expect(calls.map((c) => c.title)).toEqual(["Call number 1", "Call number 2"]);
    expect(calls[0]?.found_at).toBe("2026-12-20");
    const rejects = await w.sheets.getValues("Rejects!A2:R");
    expect(rejects).toHaveLength(1);
    expect(rejects[0]?.[2]).toContain("has passed");
  });

  it("next Sunday: re-found calls are not duplicated, new ones are added", async () => {
    const w = world([call(1), call(2)]);
    await w.job.run(day1);
    w.sheets.tabs.Inbox!.push(call(2, { found_at: "2026-12-27" }), call(4, { found_at: "2026-12-27" }));
    const sum = await w.job.run({ today: "2026-12-28", now: "2026-12-28T14:00:00Z" });

    expect(sum).toMatchObject({ added: 1, updated: 1 });
    const all = await w.storage.calls.all();
    expect(all).toHaveLength(3);
    const two = all.find((c) => c.title === "Call number 2")!;
    expect(two.firstSeen).toBe("2026-12-21T14:00:00Z");
    expect(two.lastSeen).toBe("2026-12-28T14:00:00Z");
  });

  it("expires calls whose deadline has passed", async () => {
    const w = world([call(1, { deadline: "2027-01-02" })]);
    await w.job.run(day1);
    const sum = await w.job.run({ today: "2027-01-04", now: "2027-01-04T14:00:00Z" });
    expect(sum.expired).toBe(1);
    expect((await w.storage.calls.all())[0]?.status).toBe("expired");
  });

  it("dry run changes nothing but reports the result", async () => {
    const w = world([call(1)]);
    const sum = await w.job.run({ ...day1, dryRun: true });
    expect(sum.calls).toHaveLength(1);
    expect(await w.storage.inbox.read()).toHaveLength(1);
    expect(await w.storage.calls.all()).toHaveLength(0);
  });
});

describe("picking an issue", () => {
  it("sends top N, free first then soonest deadline; leftovers roll to next week", async () => {
    const w = world(Array.from({ length: 15 }, (_, i) => call(i + 1, { deadline: `2027-02-${String(10 + i).padStart(2, "0")}` })));
    let inventory = (await w.job.run(day1)).calls;

    const week1 = pickIssue(inventory, "seattle", { sendDate: "2026-12-21", topN: 10, skipWindowDays: 3 });
    expect(week1.picks).toHaveLength(10);
    expect(week1.leftover).toBe(5);
    expect(week1.picks.slice(0, 8).every((p) => p.isFree)).toBe(true);
    inventory = markSent(inventory, week1);

    const week2 = pickIssue(inventory, "seattle", { sendDate: "2026-12-28", topN: 10, skipWindowDays: 3 });
    expect(week2.picks).toHaveLength(5);
    expect(week2.picks.some((p) => week1.picks.includes(p))).toBe(false);
  });

  it("skips calls closing within the skip window, and shares remote calls across cities", async () => {
    const w = world([call(1, { deadline: "2026-12-23" }), call(2, { region: "remote" })]);
    let inv = (await w.job.run(day1)).calls;
    const sea = pickIssue(inv, "seattle", { sendDate: "2026-12-21", topN: 10, skipWindowDays: 3 });
    expect(sea.picks.map((p) => p.title)).toEqual(["Call number 2"]);
    inv = markSent(inv, sea);
    const van = pickIssue(inv, "vancouver", { sendDate: "2026-12-21", topN: 10, skipWindowDays: 3 });
    expect(van.picks.map((p) => p.title)).toEqual(["Call number 2"]);
  });
});
