/** Reads the columns the stats page needs, skipping email addresses and IPs. */
import type { SheetsClient } from "../../sheets/client";
import type { StatsReader, StatsRows } from "../ports";
import { TABS } from "./tabs";

/** Header row + rows → objects keyed by header, with blank rows dropped. */
function rowsOf(values: string[][]): Record<string, string>[] {
  const [header = [], ...rows] = values;
  return rows.filter((r) => r.some((c) => String(c ?? "").trim())).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

const col = (tab: { columns: readonly string[] }, name: string) => String.fromCharCode(65 + tab.columns.indexOf(name));

export class SheetStatsReader implements StatsReader {
  constructor(private readonly sheets: SheetsClient) {}

  async read(): Promise<StatsRows> {
    const s = TABS.subscribers;
    const [subA, subB, events, calls, sends, runs] = await Promise.all([
      this.sheets.getValues(`${s.name}!${col(s, "region")}:${col(s, "status")}`),
      this.sheets.getValues(`${s.name}!${col(s, "created_at")}:${col(s, "source")}`),
      this.sheets.getValues(`${TABS.events.name}!A:${col(TABS.events, "country")}`),
      this.sheets.getValues(`${TABS.calls.name}!${col(TABS.calls, "status")}:${col(TABS.calls, "deadline")}`),
      this.sheets.getValues(`${TABS.sends.name}!${col(TABS.sends, "status")}:${col(TABS.sends, "at")}`),
      this.sheets.getValues(`${TABS.runs.name}!A:D`),
    ]);
    // The two Subscribers reads line up row by row, so pair them before dropping blanks.
    const subscribers = subA.slice(1).map((r, i) => ({ region: r[0] ?? "", status: r[1] ?? "", createdAt: subB[i + 1]?.[0] ?? "", source: subB[i + 1]?.[1] ?? "" })).filter((x) => x.region || x.status);
    return {
      subscribers,
      events: rowsOf(events).map((e) => ({ at: e.at ?? "", kind: e.kind ?? "", source: e.source ?? "", session: e.session ?? "", country: e.country ?? "" })),
      calls: rowsOf(calls).map((c) => ({ status: c.status ?? "", deadline: c.deadline ?? "" })),
      sends: rowsOf(sends).map((x) => ({ status: x.status ?? "", at: x.at ?? "" })),
      runs: rowsOf(runs).map((r) => ({ at: r.at ?? "", job: r.job ?? "", result: r.result ?? "", summary: r.summary ?? "" })),
    };
  }
}
