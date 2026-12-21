import type { Region } from "../config/regions";

export type SubscriberRegion = Region;

export interface Consent {
  at: string; // ISO timestamp
  ip: string;
  formTextVersion: string; // which consent wording they saw
}

export interface Subscriber {
  email: string; // lowercased, the identity
  region: SubscriberRegion;
  status: "active" | "unsubscribed" | "bounced";
  consent: Consent;
  unsubscribeToken: string;
  createdAt: string;
  /** Where they came from when they signed up ("instagram.com", "direct"…). */
  source?: string;
}

/** Storage seam: Google Sheet for the MVP, D1 later. */
export interface SubscriberStore {
  findByEmail(email: string): Promise<Subscriber | null>;
  /** Insert, or replace the row with the same email. */
  save(sub: Subscriber): Promise<void>;
  listActive(region: SubscriberRegion): Promise<Subscriber[]>;
  findByToken(token: string): Promise<Subscriber | null>;
}
