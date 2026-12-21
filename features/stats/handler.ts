/** GET /stats: checks the visitor is the owner (Cloudflare Access), gathers the numbers, draws the page. */
import type { StatsReader } from "../../shared/storage/ports";
import type { SiteConfig } from "../archive/ui/layout";
import { accessEmail, type AccessConfig } from "./access";
import { cloudflareHealth, cloudflareTraffic, type CloudflareConfig } from "./cloudflare";
import { businessMetrics, healthMetrics } from "./metrics";
import { statsPage } from "./page";

export interface StatsDeps {
  site: SiteConfig;
  reader: StatsReader;
  access: Partial<AccessConfig>;
  cloudflare: CloudflareConfig | null;
  timezone: string;
  fetcher?: typeof fetch;
}

/** The page's HTML, or null when the visitor isn't allowed (the route then answers 404, so the page stays hidden). */
export async function statsResponse(req: Request, deps: StatsDeps, now = new Date()): Promise<string | null> {
  if (!(await accessEmail(req, deps.access, deps.fetcher))) return null;
  const [rows, traffic, workers] = await Promise.all([
    deps.reader.read(),
    deps.cloudflare ? cloudflareTraffic(deps.cloudflare, now) : Promise.resolve(null),
    deps.cloudflare ? cloudflareHealth(deps.cloudflare, now) : Promise.resolve(null),
  ]);
  return statsPage(deps.site, { business: businessMetrics(rows, now), health: healthMetrics(rows, now), traffic, workers, now, timezone: deps.timezone });
}
