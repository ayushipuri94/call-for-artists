/**
 * Monday jobs. Cron fires at both possible UTC hours for each Pacific time (summer/winter);
 * `jobsDue` picks the one that matches the Pacific clock, so 9 am stays 9 am all year.
 */
import { schedule } from "../../../shared/config/schedule";
import { todayIn } from "../../../shared/dates";
import type { App } from "./container";

export type Job = "ingest" | "send";

/** Which jobs should run at this moment. Pure, so it's easy to test. */
export function jobsDue(now: Date): Job[] {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: schedule.timezone, hour: "2-digit", hour12: false, weekday: "long" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const hour = Number(parts.hour) % 24;
  const weekday = String(parts.weekday).toLowerCase();
  const due: Job[] = [];
  if (weekday === schedule.ingest.day && hour === Number(schedule.ingest.time.slice(0, 2))) due.push("ingest");
  if (weekday === schedule.send.day && hour === Number(schedule.send.time.slice(0, 2))) due.push("send");
  return due;
}

export async function runJob(app: App, job: Job, now = new Date()): Promise<void> {
  const date = todayIn(schedule.timezone, now);
  const at = now.toISOString();
  try {
    if (job === "ingest") {
      const s = await app.ingest.run({ today: date, now: at });
      await app.reporter.report({
        job, at, ok: true, alert: s.read === 0,
        summary: `${s.read === 0 ? "Inbox was EMPTY. Did Muse run on Sunday?\n" : ""}Read ${s.read}, added ${s.added}, known ${s.updated}, rejected ${s.rejected}, expired ${s.expired}. Open calls: ${s.totalOpen}.`,
      });
    } else {
      const reports = await app.send.run({ sendDate: date, now: () => new Date().toISOString() });
      await app.reporter.report({
        job, at, alert: true,
        ok: reports.every((r) => r.failed.length === 0),
        summary: reports
          .map((r) => `${r.issue.id}: ${r.issue.picks.length} calls to ${r.sent} subscribers (${r.skipped} already sent, ${r.failed.length} failed); ${r.issue.leftover} left for later`)
          .join("\n"),
      });
    }
  } catch (e) {
    await app.reporter.report({ job, at, ok: false, summary: String((e as Error)?.stack ?? e) });
  }
}
