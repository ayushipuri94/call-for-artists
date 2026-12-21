/** Once a day, write running totals (active subscribers per city, open calls) for Cloudflare's charts. */
import type { CallRepository, SubscriberStore } from "../../shared/storage/ports";
import type { MetricsSink } from "./metrics-sink";

export async function writeDailySnapshot(deps: { subscribers: SubscriberStore; calls: CallRepository; sink: MetricsSink; today: string }): Promise<void> {
  for (const region of ["seattle", "vancouver"] as const) {
    const n = (await deps.subscribers.listActive(region)).length;
    deps.sink.write({ kind: "active_subscribers", region, value: n });
  }
  const open = (await deps.calls.all()).filter((c) => c.status === "open" && c.deadline >= deps.today);
  for (const region of new Set(open.map((c) => String(c.region)))) {
    deps.sink.write({ kind: "open_calls", region, value: open.filter((c) => String(c.region) === region).length });
  }
}
