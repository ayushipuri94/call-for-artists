/** Build the whole Storage on top of one Google Sheet. */
import type { SheetsClient } from "../../sheets/client";
import type { Storage } from "../ports";
import { SheetCallRepository } from "./calls";
import { SheetEventLog, SheetInbox, SheetIssueLog, SheetRejectLog, SheetRunLog, SheetSendLog, SheetSourceList } from "./logs";
import { SheetSubscriberStore } from "./subscribers";

export { fromCallRow, toCallRow } from "./calls";
export { SUBSCRIBER_COLUMNS } from "./subscribers";
export { TABS } from "./tabs";

export function sheetStorage(sheets: SheetsClient): Storage {
  return {
    calls: new SheetCallRepository(sheets),
    inbox: new SheetInbox(sheets),
    rejects: new SheetRejectLog(sheets),
    sources: new SheetSourceList(sheets),
    subscribers: new SheetSubscriberStore(sheets),
    sends: new SheetSendLog(sheets),
    issues: new SheetIssueLog(sheets),
    events: new SheetEventLog(sheets),
    runs: new SheetRunLog(sheets),
  };
}
