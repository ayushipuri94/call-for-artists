/**
 * What the app needs from storage, as interfaces ("ports"). Features depend only on these.
 * Today they're backed by the Google Sheet (shared/storage/sheets); a database later means
 * writing new implementations of these interfaces, with no change to the features.
 */
import type { Opportunity } from "../types/opportunity";
import type { SubscriberStore } from "../types/subscriber";

export type { SubscriberStore } from "../types/subscriber";

/** The permanent list of calls. */
export interface CallRepository {
  all(): Promise<Opportunity[]>;
  /** Replace the whole list (it's small: hundreds of rows). */
  saveAll(calls: Opportunity[]): Promise<void>;
}

/** This week's raw rows from Muse. */
export interface Inbox {
  /** Every row, keyed by column name. Blank rows included, so `remove` deletes exactly what was read. */
  read(): Promise<Record<string, string>[]>;
  /** Remove the first `count` rows (the ones just read). Rows added meanwhile stay. */
  remove(count: number): Promise<void>;
}

export interface RejectedRow {
  rowNumber: number;
  row: Record<string, unknown>;
  reasons: string[];
}
export interface RejectLog {
  add(rows: RejectedRow[], at: string): Promise<void>;
}

/** Sites on the source list, used to flag calls from unknown hosts. */
export interface SourceList {
  hosts(): Promise<string[]>;
}

export interface SendRecord {
  issueId: string;
  email: string;
  status: "sent" | "failed";
  at: string;
  error?: string;
}
export interface SendLog {
  /** "issueId|email" for every successful send, so a re-run can skip them. */
  sentKeys(): Promise<Set<string>>;
  record(entries: SendRecord[]): Promise<void>;
}

export interface IssueRecord {
  issueId: string;
  region: string;
  sendDate: string;
  callIds: string[];
  recipients: number;
}
export interface IssueLog {
  record(issue: IssueRecord): Promise<void>;
}

/** signup/click/unsubscribe come from the Worker; view/form_focus/submit_click from the website (features/analytics). */
export type EventKind = "signup" | "click" | "unsubscribe" | "view" | "form_focus" | "submit_click";
export interface EventDetail {
  region?: string;
  callId?: string;
  issueId?: string;
  status?: string;
  page?: string;
  source?: string;
  session?: string;
  /** Two-letter country code Cloudflare gives each request, e.g. "US". */
  country?: string;
}
export interface EventLog {
  record(kind: EventKind, at: string, detail?: EventDetail): Promise<void>;
}

export interface RunLog {
  record(at: string, job: string, ok: boolean, summary: string): Promise<void>;
}

/** Rows the private stats page needs, as the Sheet holds them. No emails. */
export interface StatsRows {
  subscribers: { region: string; status: string; createdAt: string; source: string }[];
  events: { at: string; kind: string; source: string; session: string; country: string }[];
  calls: { status: string; deadline: string }[];
  sends: { status: string; at: string }[];
  runs: { at: string; job: string; result: string; summary: string }[];
}
export interface StatsReader {
  read(): Promise<StatsRows>;
}

/** Everything, bundled. Built once per request/job by the composition root. */
export interface Storage {
  calls: CallRepository;
  inbox: Inbox;
  rejects: RejectLog;
  sources: SourceList;
  subscribers: SubscriberStore;
  sends: SendLog;
  issues: IssueLog;
  events: EventLog;
  runs: RunLog;
}
