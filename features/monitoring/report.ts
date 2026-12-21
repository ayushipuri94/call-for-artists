import type { RunLog } from "../../shared/storage/ports";
import type { Mailer } from "../newsletter/mailer";

/**
 * Every job run writes one line to the run log, and emails the owner when something needs a look:
 * a failure, an empty Inbox on Monday (Muse didn't run?), or the weekly send summary.
 */
export class RunReporter {
  constructor(
    private readonly runs: RunLog,
    private readonly mailer: Mailer,
    private readonly ownerEmail: string,
  ) {}

  async report(run: { job: "ingest" | "send"; ok: boolean; summary: string; alert?: boolean; at: string }): Promise<void> {
    await this.runs.record(run.at, run.job, run.ok, run.summary).catch(() => undefined); // never let logging hide the real error
    if (run.ok && !run.alert) return;
    const subject = run.ok ? `Art Calls: ${run.job} summary` : `Art Calls: ${run.job} FAILED`;
    const html = `<pre style="font:14px monospace">${run.summary.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>`;
    await this.mailer.send({ to: this.ownerEmail, subject, text: run.summary, html }).catch(() => undefined);
  }
}
