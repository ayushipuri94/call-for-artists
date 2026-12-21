import type { SheetsClient } from "../../sheets/client";
import type { Opportunity, OpportunityStatus } from "../../types/opportunity";
import type { CallRepository } from "../ports";
import { dataRange, lastColumn, TABS } from "./tabs";

type Col = (typeof TABS.calls.columns)[number];
const COLS = TABS.calls.columns;

export function toCallRow(o: Opportunity): string[] {
  const v: Record<Col, string> = {
    id: o.id, status: o.status, region: o.region, deadline: o.deadline, title: o.title, organization: o.organization,
    url: o.url, city: o.city ?? "", summary: o.summary, eligibility: o.eligibility ?? "", entry_fee: o.entry_fee ?? "",
    is_free: o.isFree ? "yes" : "no", compensation: o.compensation ?? "", type: o.type ?? "", format: o.format ?? "",
    mediums: o.mediums ?? "", source: o.source ?? "", found_at: o.found_at ?? "", first_seen: o.firstSeen,
    last_seen: o.lastSeen, sent_in: o.sentIn.join("; "), alt_key: o.altKey,
  };
  return COLS.map((c) => v[c]);
}

export function fromCallRow(row: string[]): Opportunity {
  const g = (c: Col): string => row[COLS.indexOf(c)]?.trim() ?? "";
  const opt = (c: Col) => (g(c) === "" ? {} : { [c]: g(c) });
  return {
    id: g("id"), status: (g("status") || "open") as OpportunityStatus, region: g("region") as Opportunity["region"],
    deadline: g("deadline"), title: g("title"), organization: g("organization"), url: g("url"), summary: g("summary"),
    ...opt("city"), ...opt("eligibility"), ...opt("entry_fee"), ...opt("compensation"), ...opt("type"),
    ...opt("format"), ...opt("mediums"), ...opt("source"), ...opt("found_at"),
    isFree: g("is_free") === "yes", firstSeen: g("first_seen"), lastSeen: g("last_seen"),
    sentIn: g("sent_in") ? g("sent_in").split(/;\s*/) : [], altKey: g("alt_key"),
  } as Opportunity;
}

export class SheetCallRepository implements CallRepository {
  private loadedRows = 0;
  constructor(private readonly sheets: SheetsClient) {}

  async all(): Promise<Opportunity[]> {
    const rows = (await this.sheets.getValues(dataRange(TABS.calls))).filter((r) => r[0]);
    this.loadedRows = rows.length;
    return rows.map(fromCallRow);
  }

  async saveAll(calls: Opportunity[]): Promise<void> {
    if (calls.length) await this.sheets.updateValues(`${TABS.calls.name}!A2`, calls.map(toCallRow));
    // If the list shrank, clear the leftover rows below it.
    if (this.loadedRows > calls.length) await this.sheets.clear(`${TABS.calls.name}!A${calls.length + 2}:${lastColumn(COLS.length)}`);
    this.loadedRows = calls.length;
  }
}
