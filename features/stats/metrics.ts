/**
 * Business metrics for the private stats page, worked out from the Sheet's rows.
 * Pure functions: no I/O, so they're easy to test.
 */

import type { StatsRows } from "../../shared/storage/ports";

export type StatsInput = StatsRows;

export interface Bar {
  label: string;
  value: number;
  note?: string;
}

export interface BusinessMetrics {
  active: number;
  new7d: number;
  byCity: Bar[];
  unsubscribed: number;
  visits7d: number;
  visitsAll: number;
  signupRate7d: number;
  openCalls: number;
  funnel: (Bar & { last7d: number })[];
  channels: Bar[];
  sources: { source: string; channel: string; visits: number; signups: number }[];
  countries: Bar[];
  dailyVisits: Bar[];
  emailsSent: number;
  emailClicks: number;
  emailFailures: number;
}

export interface HealthMetrics {
  lastIngest?: StatsInput["runs"][number];
  lastSend?: StatsInput["runs"][number];
  failures30d: number;
  recentRuns: StatsInput["runs"];
}

const DAY = 864e5;

/** Sorts a source (a site name or a utm tag) into a plain bucket. AI is checked first so gemini.google.com counts as AI. */
export function channelOf(source: string): string {
  const s = source.toLowerCase();
  if (!s || s === "direct") return "Direct or hidden";
  if (/chatgpt|openai|perplexity|claude|anthropic|gemini|copilot|meta\.ai|you\.com|phind|deepseek|mistral|grok/.test(s)) return "AI assistants";
  if (/google|bing|duckduckgo|yahoo|ecosia|baidu|yandex|search\.brave|startpage|qwant/.test(s)) return "Search engines";
  if (/instagram|facebook|^fb|threads|tiktok|pinterest|reddit|linkedin|twitter|^x\.com|^t\.co$|bsky|mastodon|youtube/.test(s)) return "Social media";
  if (/mail|newsletter|outlook|substack/.test(s)) return "Email";
  return "Other websites";
}

const countryName = (code: string): string => {
  if (!code) return "Not recorded";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

const uniqueSessions = (events: StatsInput["events"]) => new Set(events.filter((e) => e.session).map((e) => e.session)).size;

/** Counts unique visits (sessions) and signups per key. */
function groupVisits(events: StatsInput["events"], key: (e: StatsInput["events"][number]) => string) {
  const by = new Map<string, { visits: Set<string>; signups: number }>();
  for (const e of events) {
    if (e.kind !== "view" && e.kind !== "signup") continue;
    const k = key(e);
    const g = by.get(k) ?? { visits: new Set<string>(), signups: 0 };
    if (e.kind === "view" && e.session) g.visits.add(e.session);
    if (e.kind === "signup") g.signups += 1;
    by.set(k, g);
  }
  return [...by.entries()].map(([k, g]) => ({ key: k, visits: g.visits.size, signups: g.signups })).sort((a, b) => b.visits - a.visits || b.signups - a.signups);
}

export function businessMetrics(d: StatsInput, now: Date): BusinessMetrics {
  const since7 = new Date(now.getTime() - 7 * DAY).toISOString();
  const today = now.toISOString().slice(0, 10);
  const active = d.subscribers.filter((s) => s.status === "active");
  const views = d.events.filter((e) => e.kind === "view");
  const recent = d.events.filter((e) => e.at >= since7);
  const visits7d = uniqueSessions(recent.filter((e) => e.kind === "view"));
  const signups7d = recent.filter((e) => e.kind === "signup").length;
  const visitsAll = uniqueSessions(views);

  const step = (kind: string, events: StatsInput["events"]) =>
    kind === "signup" ? events.filter((e) => e.kind === "signup").length : uniqueSessions(events.filter((e) => e.kind === kind));
  const funnel = (
    [
      ["view", "Visited the site"],
      ["form_focus", "Clicked into the email box"],
      ["submit_click", "Clicked the signup button"],
      ["signup", "Subscribed"],
    ] as const
  ).map(([kind, label]) => ({ label, value: step(kind, d.events), last7d: step(kind, recent) }));

  const countryVisits = new Map<string, Set<string>>();
  for (const e of views) if (e.session) countryVisits.set(e.country, (countryVisits.get(e.country) ?? new Set()).add(e.session));
  const countries = [...countryVisits.entries()]
    .map(([code, s]) => ({ code, label: countryName(code), value: s.size }))
    .sort((a, b) => Number(a.code === "") - Number(b.code === "") || b.value - a.value)
    .map(({ label, value }) => ({ label, value }));

  const dailyVisits: Bar[] = [];
  for (let i = 29; i >= 0; i--) {
    const day = new Date(now.getTime() - i * DAY).toISOString().slice(0, 10);
    dailyVisits.push({ label: day, value: uniqueSessions(views.filter((e) => e.at.startsWith(day))) });
  }

  const sent = d.sends.filter((s) => s.status === "sent").length;
  return {
    active: active.length,
    new7d: active.filter((s) => s.createdAt >= since7).length,
    byCity: ["seattle", "vancouver"].map((r) => ({ label: r[0]!.toUpperCase() + r.slice(1), value: active.filter((s) => s.region === r).length })),
    unsubscribed: d.subscribers.filter((s) => s.status === "unsubscribed").length,
    visits7d,
    visitsAll,
    signupRate7d: visits7d ? signups7d / visits7d : 0,
    openCalls: d.calls.filter((c) => c.status === "open" && c.deadline >= today).length,
    funnel,
    channels: groupVisits(d.events, (e) => channelOf(e.source)).map((g) => ({ label: g.key, value: g.visits, note: `${g.signups} subscribed` })),
    sources: groupVisits(d.events, (e) => e.source || "direct").map((g) => ({ source: g.key, channel: channelOf(g.key), visits: g.visits, signups: g.signups })),
    countries,
    dailyVisits,
    emailsSent: sent,
    emailClicks: d.events.filter((e) => e.kind === "click").length,
    emailFailures: d.sends.filter((s) => s.status && s.status !== "sent").length,
  };
}

export function healthMetrics(d: StatsInput, now: Date): HealthMetrics {
  const since30 = new Date(now.getTime() - 30 * DAY).toISOString();
  const runs = [...d.runs].sort((a, b) => (a.at < b.at ? 1 : -1));
  const lastIngest = runs.find((r) => /ingest|curate|update/i.test(r.job));
  const lastSend = runs.find((r) => /send|newsletter|email/i.test(r.job));
  return {
    ...(lastIngest ? { lastIngest } : {}),
    ...(lastSend ? { lastSend } : {}),
    failures30d: runs.filter((r) => r.result !== "ok" && r.at >= since30).length,
    recentRuns: runs.slice(0, 10),
  };
}
