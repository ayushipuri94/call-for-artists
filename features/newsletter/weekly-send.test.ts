import { describe, expect, it } from "vitest";
import { inboxRow, memoryStorage } from "../../shared/storage/testing";
import { WeeklyIngest } from "../ingest/weekly-ingest";
import { MemoryMailer } from "./mailer";
import { prettyDate, renderIssueEmail } from "./template";
import { WeeklySend } from "./weekly-send";

const row = (n: number, region = "seattle") =>
  inboxRow({ compensation: "<script>x</script>", title: `Call ${n} <b>`, organization: `Org ${n}`, url: `https://o${n}.example/c`, deadline: `2027-02-${String(n).padStart(2, "0")}`, region, summary: `Summary for call number ${n}.`, entry_fee: "0" });
const sub = (email: string, region: string, status = "active") => [email, region, status, "", "", "", `tok-${email}`, ""];
const config = { siteUrl: "https://site.example/calls", mailingAddress: "PO Box 1, Seattle WA" };
const run = { sendDate: "2026-12-21", now: () => "2026-12-21T17:00:00Z" };

async function world(inbox: string[][], subscribers: string[][]) {
  const w = memoryStorage({ inbox, subscribers });
  await new WeeklyIngest(w.storage).run({ today: "2026-12-21", now: "2026-12-21T14:00:00Z" });
  const mailer = new MemoryMailer();
  return { ...w, mailer, job: new WeeklySend(w.storage, mailer, config) };
}

describe("template", () => {
  it("formats dates and includes the footer", () => {
    expect(prettyDate("2027-01-15")).toBe("Fri, Jan 15");
    const e = renderIssueEmail({ issueId: "i", region: "seattle", siteUrl: "https://s", unsubscribeUrl: "https://s/u", mailingAddress: "PO Box 1", picks: [] });
    expect(e.subject).toBe("0 art calls in Seattle this week");
    expect(e.html).toContain("PO Box 1");
  });
});

describe("weekly send", () => {
  it("emails active subscribers in each city, with one-click unsubscribe, and marks calls sent", async () => {
    const w = await world([row(10), row(11, "vancouver"), row(12, "remote")], [sub("a@x.co", "seattle"), sub("b@x.co", "vancouver"), sub("c@x.co", "seattle", "unsubscribed")]);
    const reports = await w.job.run(run);

    expect(w.mailer.sent.map((m) => m.to).sort()).toEqual(["a@x.co", "b@x.co"]);
    const a = w.mailer.sent.find((m) => m.to === "a@x.co")!;
    expect(a.subject).toBe("2 art calls in Seattle this week");
    expect(a.html).toContain("Call 10 &lt;b&gt;");
    expect(a.html).not.toMatch(/<script/);
    expect(a.html).not.toContain("Call 11");
    expect(a.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(a.html).toContain("/unsubscribe?token=tok-a%40x.co");
    expect(reports.map((r) => r.sent)).toEqual([1, 1]);

    const calls = await w.storage.calls.all();
    expect(calls.find((c) => c.title.startsWith("Call 12"))?.sentIn).toEqual(["2026-12-21-seattle", "2026-12-21-vancouver"]);
    expect(await w.sheets.getValues("Issues!A2:F")).toHaveLength(2);
  });

  it("a re-run after a partial failure only retries who was missed", async () => {
    const w = await world([row(10)], [sub("a@x.co", "seattle"), sub("b@x.co", "seattle")]);
    w.mailer.failFor.add("b@x.co");
    const first = await w.job.run(run);
    expect(first[0]?.failed.map((f) => f.email)).toEqual(["b@x.co"]);

    // As if the first run crashed before saving Calls: same issue gets picked again.
    w.mailer.failFor.clear();
    w.mailer.sent = [];
    const calls = await w.storage.calls.all();
    await w.storage.calls.saveAll(calls.map((c) => ({ ...c, sentIn: [] })));
    const second = await w.job.run(run);
    expect(w.mailer.sent.map((m) => m.to)).toEqual(["b@x.co"]);
    expect(second[0]).toMatchObject({ sent: 1, skipped: 1 });
  });

  it("test send goes to one address and records nothing", async () => {
    const w = await world([row(10)], [sub("a@x.co", "seattle")]);
    await w.job.run({ ...run, onlyTo: "me@x.co" });
    expect(w.mailer.sent.map((m) => m.to)).toEqual(["me@x.co"]);
    expect((await w.storage.calls.all())[0]?.sentIn).toEqual([]);
    expect(await w.sheets.getValues("Sends!A2:E")).toEqual([]);
  });
});
