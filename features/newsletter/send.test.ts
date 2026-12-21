import { describe, expect, it } from "vitest";
import { FakeSheets } from "../../shared/sheets/fake";
import { CALLS_COLUMNS, fromCallRow } from "../ingest/calls-sheet";
import { runWeeklyIngest } from "../ingest/run";
import { SUBSCRIBER_COLUMNS, SheetSubscriberStore } from "../signup/store";
import { MemoryMailer } from "./mailer";
import { runWeeklySend } from "./send";
import { prettyDate, renderIssueEmail } from "./template";

const INBOX = ["title", "organization", "url", "deadline", "region", "city", "summary", "eligibility", "entry_fee", "compensation", "type", "format", "mediums", "source", "found_at"];
const row = (n: number, region = "seattle", fee = "0") =>
  INBOX.map((h) => ({ compensation: "<script>x</script>", title: `Call ${n} <b>`, organization: `Org ${n}`, url: `https://o${n}.example/c`, deadline: `2027-02-${String(n).padStart(2, "0")}`, region, summary: `Summary for call number ${n}.`, entry_fee: fee } as Record<string, string>)[h] ?? "");
const sub = (email: string, region: string, status = "active") => [email, region, status, "", "", "", `tok-${email}`, ""];

async function world(inbox: string[][], subs: string[][]) {
  const sheets = new FakeSheets({
    Inbox: [INBOX, ...inbox],
    Calls: [[...CALLS_COLUMNS]],
    Rejects: [["x"]],
    Sources: [["region"]],
    Subscribers: [[...SUBSCRIBER_COLUMNS], ...subs],
    Sends: [["issue_id", "email", "status", "at", "error"]],
    Issues: [["issue_id"]],
  });
  await runWeeklyIngest(sheets, { today: "2026-12-21", now: "2026-12-21T14:00:00Z" });
  return { sheets, store: new SheetSubscriberStore(sheets), mailer: new MemoryMailer() };
}
const opts = { sendDate: "2026-12-21", siteUrl: "https://site.example/calls", mailingAddress: "PO Box 1, Seattle WA", now: () => "2026-12-21T17:00:00Z" };

describe("template", () => {
  it("formats dates and escapes text", () => {
    expect(prettyDate("2027-01-15")).toBe("Fri, Jan 15");
    const e = renderIssueEmail({ issueId: "i", regionLabel: "Seattle", regionPath: "seattle", siteUrl: "https://s", unsubscribeUrl: "https://s/u", mailingAddress: "PO Box 1", picks: [] });
    expect(e.subject).toBe("0 art calls in Seattle this week");
    expect(e.html).toContain("PO Box 1");
  });
});

describe("weekly send", () => {
  it("emails active subscribers in each region, with one-click unsubscribe, and marks calls sent", async () => {
    const w = await world([row(10), row(11, "vancouver"), row(12, "remote")], [sub("a@x.co", "seattle"), sub("b@x.co", "vancouver"), sub("c@x.co", "seattle", "unsubscribed")]);
    const reports = await runWeeklySend(w.sheets, w.store, w.mailer, opts);

    expect(w.mailer.sent.map((m) => m.to).sort()).toEqual(["a@x.co", "b@x.co"]);
    const a = w.mailer.sent.find((m) => m.to === "a@x.co")!;
    expect(a.subject).toBe("2 art calls in Seattle this week");
    expect(a.html).toContain("Call 10 &lt;b&gt;");
    expect(a.html).not.toMatch(/<script/);
    expect(a.html).not.toContain("Call 11");
    expect(a.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(a.html).toContain("/unsubscribe?token=tok-a%40x.co");
    expect(reports.map((r) => r.sent)).toEqual([1, 1]);

    const calls = (await w.sheets.getValues("Calls!A2:V")).map(fromCallRow);
    expect(calls.find((c) => c.title.startsWith("Call 12"))?.sentIn).toEqual(["2026-12-21-seattle", "2026-12-21-vancouver"]);
    expect(await w.sheets.getValues("Issues!A2:F")).toHaveLength(2);
  });

  it("a re-run after a partial failure only retries who was missed", async () => {
    const w = await world([row(10)], [sub("a@x.co", "seattle"), sub("b@x.co", "seattle")]);
    w.mailer.failFor.add("b@x.co");
    const first = await runWeeklySend(w.sheets, w.store, w.mailer, opts);
    expect(first[0]?.failed.map((f) => f.email)).toEqual(["b@x.co"]);

    // Calls were marked sent, so re-running the same day would pick nothing new: retry uses the same issue via test of Sends skip.
    w.mailer.failFor.clear();
    w.mailer.sent = [];
    // Simulate the retry by un-marking (as if the first run crashed before saving Calls).
    w.sheets.tabs.Calls = [[...CALLS_COLUMNS], ...(await w.sheets.getValues("Calls!A2:V")).map((r) => { r[20] = ""; return r; })];
    const second = await runWeeklySend(w.sheets, w.store, w.mailer, opts);
    expect(w.mailer.sent.map((m) => m.to)).toEqual(["b@x.co"]);
    expect(second[0]).toMatchObject({ sent: 1, skipped: 1 });
  });

  it("test send goes to one address and marks nothing", async () => {
    const w = await world([row(10)], [sub("a@x.co", "seattle")]);
    await runWeeklySend(w.sheets, w.store, w.mailer, { ...opts, onlyTo: "me@x.co" });
    expect(w.mailer.sent.map((m) => m.to)).toEqual(["me@x.co"]);
    const calls = (await w.sheets.getValues("Calls!A2:V")).map(fromCallRow);
    expect(calls[0]?.sentIn).toEqual([]);
  });
});
