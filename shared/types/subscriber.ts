import type { RegionCode } from "./opportunity";

export interface Consent {
  at: string; // ISO timestamp
  ip: string;
  formTextVersion: string; // which consent wording they saw
}

export interface Subscriber {
  id: string;
  email: string;
  region: Exclude<RegionCode, "remote">;
  /** Empty for now. New filters (online/offline, distance, type, medium) land here. */
  preferences: Record<string, unknown>;
  consent: Consent;
  status: "active" | "unsubscribed" | "bounced";
  unsubscribeToken: string;
  createdAt: string;
}

/** Storage seam: Google Sheet for the MVP, D1 later. */
export interface SubscriberStore {
  findByEmail(email: string): Promise<Subscriber | null>;
  add(sub: Subscriber): Promise<void>;
  listActive(region: Subscriber["region"]): Promise<Subscriber[]>;
  unsubscribe(token: string): Promise<boolean>;
}
