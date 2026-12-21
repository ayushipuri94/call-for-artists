import type { SheetsClient } from "../../shared/sheets/client";
import type { Mailer } from "../newsletter/mailer";

/**
 * Every run writes one line to the Runs tab, and emails you when something needs a look:
 * a failure, an empty Inbox on Monday (Muse didn't run?), or the weekly send summary.
 */
export async function recordRun(
  deps: { sheets: SheetsClient; mailer: Mailer; ownerEmail: string; now: string },
  run: { job: "ingest" | "send"; ok: boolean; summary: string; alert?: boolean },
): Promise<void> {
  await deps.sheets
    .appendValues("Runs!A1", [[deps.now, run.job, run.ok ? "ok" : "FAILED", run.summary.slice(0, 1000)]])
    .catch(() => undefined); // never let logging hide the real error
  if (!run.ok || run.alert) {
    const subject = run.ok ? `Art Calls: ${run.job} summary` : `Art Calls: ${run.job} FAILED`;
    await deps.mailer
      .send({ to: deps.ownerEmail, subject, text: run.summary, html: `<pre style="font:14px monospace">${run.summary.replace(/</g, "&lt;")}</pre>` })
      .catch(() => undefined);
  }
}
