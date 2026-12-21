/** The Sheet's tabs and their columns, in one place. Keep in sync with the Sheet's header rows. */
export const TABS = {
  inbox: { name: "Inbox", columns: ["title", "organization", "url", "deadline", "region", "city", "summary", "eligibility", "entry_fee", "compensation", "type", "format", "mediums", "source", "found_at"] },
  calls: { name: "Calls", columns: ["id", "status", "region", "deadline", "title", "organization", "url", "city", "summary", "eligibility", "entry_fee", "is_free", "compensation", "type", "format", "mediums", "source", "found_at", "first_seen", "last_seen", "sent_in", "alt_key"] },
  rejects: { name: "Rejects", columns: ["rejected_at", "sheet_row", "reasons"] }, // + the inbox columns
  sources: { name: "Sources", columns: ["region", "kind", "name", "url", "notes"] },
  subscribers: { name: "Subscribers", columns: ["email", "region", "status", "consent_at", "consent_ip", "form_text_version", "unsubscribe_token", "created_at", "source"] },
  sends: { name: "Sends", columns: ["issue_id", "email", "status", "at", "error"] },
  issues: { name: "Issues", columns: ["issue_id", "region", "send_date", "calls", "recipients", "call_ids"] },
  events: { name: "Events", columns: ["at", "kind", "region", "call_id", "issue_id", "status", "page", "source", "session", "country"] },
  runs: { name: "Runs", columns: ["at", "job", "result", "summary"] },
} as const;

/** "A".."Z" for a column count, e.g. 22 -> "V". */
export const lastColumn = (n: number) => String.fromCharCode(64 + n);
/** Data rows of a tab (row 2 down), e.g. "Calls!A2:V". */
export const dataRange = (t: { name: string; columns: readonly string[] }) => `${t.name}!A2:${lastColumn(t.columns.length)}`;
