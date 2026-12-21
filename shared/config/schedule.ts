import type { Region } from "./regions";

/** Everything about timing and issue size lives here, not in feature code. */
export const schedule = {
  timezone: "America/Los_Angeles",
  ingest: { day: "monday", time: "06:00" },
  send: { day: "monday", time: "09:00" },
  /** Calls per region per issue. */
  topN: 10,
  /** Optional per-region override, e.g. { vancouver: 8 }. */
  topNByRegion: {} as Partial<Record<Region, number>>,
  /** Skip calls whose deadline is fewer than this many days after the send. */
  skipWindowDays: 3,
} as const;

export function topNFor(region: Region): number {
  return schedule.topNByRegion[region] ?? schedule.topN;
}
