import type { SheetsClient } from "./client";

/** In-memory Sheets for tests. Ranges are read as "Tab!A<row>..."; columns always start at A. */
export class FakeSheets implements SheetsClient {
  constructor(public tabs: Record<string, string[][]>) {}

  private parse(range: string): { tab: string; start: number } {
    const [rawTab = "", cells = "A1"] = range.split("!");
    const tab = rawTab.replace(/^'|'$/g, "");
    const m = cells.match(/^[A-Z]+(\d+)?/);
    return { tab, start: m?.[1] ? Number(m[1]) : 1 };
  }

  private rows(tab: string): string[][] {
    return (this.tabs[tab] ??= []);
  }

  async getValues(range: string): Promise<string[][]> {
    const { tab, start } = this.parse(range);
    const rows = this.rows(tab).slice(start - 1).map((r) => [...r]);
    while (rows.length && rows.at(-1)!.every((c) => c === "")) rows.pop();
    return rows;
  }

  async updateValues(range: string, values: (string | number | boolean)[][]): Promise<void> {
    const { tab, start } = this.parse(range);
    const rows = this.rows(tab);
    values.forEach((v, i) => (rows[start - 1 + i] = v.map(String)));
  }

  async appendValues(range: string, values: (string | number | boolean)[][]): Promise<void> {
    const rows = this.rows(this.parse(range).tab);
    while (rows.length && rows.at(-1)!.every((c) => c === "")) rows.pop();
    rows.push(...values.map((v) => v.map(String)));
  }

  async clear(range: string): Promise<void> {
    const { tab, start } = this.parse(range);
    const rows = this.rows(tab);
    for (let i = start - 1; i < rows.length; i++) rows[i] = [];
  }

  async deleteRows(tab: string, startIndex: number, endIndex: number): Promise<void> {
    this.rows(tab).splice(startIndex, endIndex - startIndex);
  }
}
