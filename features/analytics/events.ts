import type { SheetsClient } from "../../shared/sheets/client";
import type { Opportunity } from "../../shared/types/opportunity";

/** Our own events, written to the Events tab: signups and email clicks. Site visits come from Cloudflare Web Analytics. */
export type EventKind = "signup" | "click" | "unsubscribe";

export async function logEvent(sheets: SheetsClient, kind: EventKind, at: string, detail: Record<string, string>): Promise<void> {
  await sheets.appendValues("Events!A1", [[at, kind, detail.region ?? "", detail.callId ?? "", detail.issueId ?? "", detail.status ?? ""]]);
}

/**
 * /go/:callId?i=issueId — count the click, then send the reader to the call's page.
 * Only ids that exist in Calls redirect, so this can't be abused as an open redirect.
 */
export function resolveClick(calls: Opportunity[], callId: string): string | null {
  return calls.find((c) => c.id === callId)?.url ?? null;
}
