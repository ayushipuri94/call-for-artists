/** Test helper: a full Storage backed by an in-memory Sheet with every tab's header row. */
import { FakeSheets } from "../sheets/fake";
import { sheetStorage, TABS } from "./sheets";

export function memoryStorage(rows: Partial<Record<keyof typeof TABS, string[][]>> = {}) {
  const tabs: Record<string, string[][]> = {};
  for (const [key, t] of Object.entries(TABS)) {
    const header = key === "rejects" ? [...t.columns, ...TABS.inbox.columns] : [...t.columns];
    tabs[t.name] = [header, ...(rows[key as keyof typeof TABS] ?? [])];
  }
  const sheets = new FakeSheets(tabs);
  return { sheets, storage: sheetStorage(sheets) };
}

/** A row for the Inbox tab, in column order. */
export const inboxRow = (fields: Record<string, string>) => TABS.inbox.columns.map((c) => fields[c] ?? "");
