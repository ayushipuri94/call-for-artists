/**
 * Cloudflare's own numbers for the stats page, from its GraphQL Analytics API:
 * Web Analytics (page views, visits, countries, referrers) and Worker health (requests, errors).
 * Needs an API token with "Account Analytics: Read". Without one the page shows how to add it.
 */

export interface CloudflareConfig {
  token: string;
  accountId: string;
  siteTag: string; // Web Analytics site
  scripts: string[]; // Worker names to report on
}

export interface CloudflareTraffic {
  pageViews30d: number;
  visits30d: number;
  pageViews7d: number;
  visits7d: number;
  daily: { date: string; pageViews: number; visits: number }[];
  countries: { label: string; value: number }[];
  referrers: { label: string; value: number }[];
  paths: { label: string; value: number }[];
}

export interface CloudflareHealth {
  workers: { script: string; requests: number; errors: number; cpuP50: number; cpuP99: number }[];
  daily: { date: string; requests: number; errors: number }[];
}

export type CloudflareResult<T> = { ok: true; data: T } | { ok: false; error: string };

const ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";
const DAY = 864e5;
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

async function graphql<T>(cfg: CloudflareConfig, query: string, variables: object): Promise<T> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.token}`, "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const body = (await res.json().catch(() => ({}))) as { data?: T; errors?: { message: string }[] | null };
  if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join("; "));
  if (!res.ok || !body.data) throw new Error(`Cloudflare answered ${res.status}`);
  return body.data;
}

const TRAFFIC = `query ($account: String!, $site: String!, $from: Date!, $to: Date!) {
  viewer { accounts(filter: { accountTag: $account }) {
    byDate: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $site, date_geq: $from, date_leq: $to }, limit: 100, orderBy: [date_ASC]) {
      count sum { visits } dimensions { date }
    }
    byCountry: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $site, date_geq: $from, date_leq: $to }, limit: 15, orderBy: [count_DESC]) {
      count dimensions { countryName }
    }
    byReferrer: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $site, date_geq: $from, date_leq: $to }, limit: 15, orderBy: [count_DESC]) {
      count dimensions { refererHost }
    }
    byPath: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $site, date_geq: $from, date_leq: $to }, limit: 10, orderBy: [count_DESC]) {
      count dimensions { requestPath }
    }
  } }
}`;

interface Group<D> {
  count: number;
  sum?: { visits: number };
  dimensions: D;
}
interface TrafficData {
  viewer: {
    accounts: {
      byDate: Group<{ date: string }>[];
      byCountry: Group<{ countryName: string }>[];
      byReferrer: Group<{ refererHost: string }>[];
      byPath: Group<{ requestPath: string }>[];
    }[];
  };
}

export async function cloudflareTraffic(cfg: CloudflareConfig, now: Date): Promise<CloudflareResult<CloudflareTraffic>> {
  try {
    const d = await graphql<TrafficData>(cfg, TRAFFIC, { account: cfg.accountId, site: cfg.siteTag, from: isoDate(new Date(now.getTime() - 29 * DAY)), to: isoDate(now) });
    const a = d.viewer.accounts[0];
    if (!a) throw new Error("The token can't see this Cloudflare account.");
    const daily = a.byDate.map((g) => ({ date: g.dimensions.date, pageViews: g.count, visits: g.sum?.visits ?? 0 }));
    const since7 = isoDate(new Date(now.getTime() - 6 * DAY));
    const recent = daily.filter((x) => x.date >= since7);
    const sum = (xs: typeof daily, k: "pageViews" | "visits") => xs.reduce((n, x) => n + x[k], 0);
    return {
      ok: true,
      data: {
        pageViews30d: sum(daily, "pageViews"),
        visits30d: sum(daily, "visits"),
        pageViews7d: sum(recent, "pageViews"),
        visits7d: sum(recent, "visits"),
        daily,
        countries: a.byCountry.map((g) => ({ label: g.dimensions.countryName || "Unknown", value: g.count })),
        referrers: a.byReferrer.map((g) => ({ label: g.dimensions.refererHost || "Direct or hidden", value: g.count })),
        paths: a.byPath.map((g) => ({ label: g.dimensions.requestPath || "/", value: g.count })),
      },
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

const HEALTH = `query ($account: String!, $scripts: [String!], $from: Time!, $to: Time!) {
  viewer { accounts(filter: { accountTag: $account }) {
    byScript: workersInvocationsAdaptive(filter: { scriptName_in: $scripts, datetime_geq: $from, datetime_leq: $to }, limit: 20) {
      sum { requests errors } quantiles { cpuTimeP50 cpuTimeP99 } dimensions { scriptName }
    }
    byDate: workersInvocationsAdaptive(filter: { scriptName_in: $scripts, datetime_geq: $from, datetime_leq: $to }, limit: 100, orderBy: [date_ASC]) {
      sum { requests errors } dimensions { date }
    }
  } }
}`;

interface HealthData {
  viewer: {
    accounts: {
      byScript: { sum: { requests: number; errors: number }; quantiles: { cpuTimeP50: number; cpuTimeP99: number }; dimensions: { scriptName: string } }[];
      byDate: { sum: { requests: number; errors: number }; dimensions: { date: string } }[];
    }[];
  };
}

export async function cloudflareHealth(cfg: CloudflareConfig, now: Date): Promise<CloudflareResult<CloudflareHealth>> {
  try {
    const d = await graphql<HealthData>(cfg, HEALTH, {
      account: cfg.accountId,
      scripts: cfg.scripts,
      from: new Date(now.getTime() - 7 * DAY).toISOString(),
      to: now.toISOString(),
    });
    const a = d.viewer.accounts[0];
    if (!a) throw new Error("The token can't see this Cloudflare account.");
    const daily = new Map<string, { requests: number; errors: number }>();
    for (const g of a.byDate) {
      const x = daily.get(g.dimensions.date) ?? { requests: 0, errors: 0 };
      daily.set(g.dimensions.date, { requests: x.requests + g.sum.requests, errors: x.errors + g.sum.errors });
    }
    const workers = new Map<string, CloudflareHealth["workers"][number]>();
    for (const g of a.byScript) {
      const w = workers.get(g.dimensions.scriptName) ?? { script: g.dimensions.scriptName, requests: 0, errors: 0, cpuP50: 0, cpuP99: 0 };
      workers.set(g.dimensions.scriptName, {
        script: w.script,
        requests: w.requests + g.sum.requests,
        errors: w.errors + g.sum.errors,
        cpuP50: Math.max(w.cpuP50, g.quantiles.cpuTimeP50),
        cpuP99: Math.max(w.cpuP99, g.quantiles.cpuTimeP99),
      });
    }
    return { ok: true, data: { workers: [...workers.values()], daily: [...daily.entries()].map(([date, x]) => ({ date, ...x })).sort((p, q) => (p.date < q.date ? -1 : 1)) } };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
