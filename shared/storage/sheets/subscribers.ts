import { REGION_KEYS } from "../../config/regions";
import type { SheetsClient } from "../../sheets/client";
import type { Subscriber, SubscriberRegion, SubscriberStore } from "../../types/subscriber";
import { dataRange, TABS } from "./tabs";

/** Subscribers tab columns, in order. */
export const SUBSCRIBER_COLUMNS = TABS.subscribers.columns;

const toRow = (s: Subscriber): string[] => [
  s.email, s.region, s.status, s.consent.at, s.consent.ip, s.consent.formTextVersion, s.unsubscribeToken, s.createdAt, s.source ?? "",
];

const fromRow = (r: string[]): Subscriber => ({
  email: r[0] ?? "",
  region: (r[1] || REGION_KEYS[0]) as SubscriberRegion,
  status: (r[2] || "active") as Subscriber["status"],
  consent: { at: r[3] ?? "", ip: r[4] ?? "", formTextVersion: r[5] ?? "" },
  unsubscribeToken: r[6] ?? "",
  createdAt: r[7] ?? "",
  ...(r[8] ? { source: r[8] } : {}),
});

export class SheetSubscriberStore implements SubscriberStore {
  constructor(private readonly sheets: SheetsClient) {}

  /** Every subscriber with its sheet row number (row 2 = first subscriber). */
  private async rows(): Promise<{ row: number; sub: Subscriber }[]> {
    const values = await this.sheets.getValues(dataRange(TABS.subscribers));
    return values
      .map((r, i) => ({ row: i + 2, sub: fromRow(r) }))
      .filter((x) => x.sub.email !== "");
  }

  async findByEmail(email: string): Promise<Subscriber | null> {
    const e = email.trim().toLowerCase();
    return (await this.rows()).find((x) => x.sub.email.toLowerCase() === e)?.sub ?? null;
  }

  async findByToken(token: string): Promise<Subscriber | null> {
    if (!token) return null;
    return (await this.rows()).find((x) => x.sub.unsubscribeToken === token)?.sub ?? null;
  }

  async listActive(region: SubscriberRegion): Promise<Subscriber[]> {
    return (await this.rows()).map((x) => x.sub).filter((s) => s.status === "active" && s.region === region);
  }

  async save(sub: Subscriber): Promise<void> {
    const existing = (await this.rows()).find((x) => x.sub.email.toLowerCase() === sub.email.toLowerCase());
    if (existing) await this.sheets.updateValues(`${TABS.subscribers.name}!A${existing.row}`, [toRow(sub)]);
    else await this.sheets.appendValues(`${TABS.subscribers.name}!A1`, [toRow(sub)]);
  }
}
