/** The append-only tabs: Inbox, Rejects, Sources, Sends, Issues, Events, Runs. */
import type { SheetsClient } from "../../sheets/client";
import type { EventDetail, EventKind, EventLog, Inbox, IssueLog, IssueRecord, RejectedRow, RejectLog, RunLog, SendLog, SendRecord, SourceList } from "../ports";
import { dataRange, lastColumn, TABS } from "./tabs";

export class SheetInbox implements Inbox {
  constructor(private readonly sheets: SheetsClient) {}
  async read(): Promise<Record<string, string>[]> {
    const [header = [], ...rows] = await this.sheets.getValues(`${TABS.inbox.name}!A1:${lastColumn(TABS.inbox.columns.length)}`);
    return rows.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] ?? ""])));
  }
  async remove(count: number): Promise<void> {
    await this.sheets.deleteRows(TABS.inbox.name, 1, 1 + count);
  }
}

export class SheetRejectLog implements RejectLog {
  constructor(private readonly sheets: SheetsClient) {}
  async add(rows: RejectedRow[], at: string): Promise<void> {
    await this.sheets.appendValues(
      `${TABS.rejects.name}!A1`,
      rows.map((r) => [at, r.rowNumber, r.reasons.join("; "), ...TABS.inbox.columns.map((c) => String(r.row[c] ?? ""))]),
    );
  }
}

export class SheetSourceList implements SourceList {
  constructor(private readonly sheets: SheetsClient) {}
  async hosts(): Promise<string[]> {
    const urlCol = TABS.sources.columns.indexOf("url");
    return (await this.sheets.getValues(dataRange(TABS.sources)))
      .map((r) => r[urlCol] ?? "")
      .filter((u) => u.startsWith("http"))
      .map((u) => new URL(u).hostname);
  }
}

export class SheetSendLog implements SendLog {
  constructor(private readonly sheets: SheetsClient) {}
  async sentKeys(): Promise<Set<string>> {
    const rows = await this.sheets.getValues(dataRange(TABS.sends));
    return new Set(rows.filter((r) => r[2] === "sent").map((r) => `${r[0]}|${r[1]}`));
  }
  async record(entries: SendRecord[]): Promise<void> {
    if (entries.length) await this.sheets.appendValues(`${TABS.sends.name}!A1`, entries.map((e) => [e.issueId, e.email, e.status, e.at, e.error ?? ""]));
  }
}

export class SheetIssueLog implements IssueLog {
  constructor(private readonly sheets: SheetsClient) {}
  async record(i: IssueRecord): Promise<void> {
    await this.sheets.appendValues(`${TABS.issues.name}!A1`, [[i.issueId, i.region, i.sendDate, String(i.callIds.length), String(i.recipients), i.callIds.join("; ")]]);
  }
}

export class SheetEventLog implements EventLog {
  constructor(private readonly sheets: SheetsClient) {}
  async record(kind: EventKind, at: string, d: EventDetail = {}): Promise<void> {
    await this.sheets.appendValues(`${TABS.events.name}!A1`, [
      [at, kind, d.region ?? "", d.callId ?? "", d.issueId ?? "", d.status ?? "", d.page ?? "", d.source ?? "", d.session ?? "", d.country ?? ""],
    ]);
  }
}

export class SheetRunLog implements RunLog {
  constructor(private readonly sheets: SheetsClient) {}
  async record(at: string, job: string, ok: boolean, summary: string): Promise<void> {
    await this.sheets.appendValues(`${TABS.runs.name}!A1`, [[at, job, ok ? "ok" : "FAILED", summary.slice(0, 1000)]]);
  }
}
