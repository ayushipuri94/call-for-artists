/**
 * Composition root: the only place that picks concrete implementations (Google Sheet, Amazon SES,
 * Turnstile) and hands them to the features. Everything else depends on interfaces.
 */
import { REGION_AREAS } from "../../../shared/config/regions";
import { GoogleSheetsClient } from "../../../shared/sheets/client";
import type { Storage, StatsReader } from "../../../shared/storage/ports";
import { SheetStatsReader } from "../../../shared/storage/sheets/stats";
import { schedule } from "../../../shared/config/schedule";
import type { StatsDeps } from "../../../features/stats/handler";
import { AnalyticsEngineSink, noMetrics, withMetrics, type MetricsSink } from "../../../features/analytics/metrics-sink";
import { sheetStorage } from "../../../shared/storage/sheets";
import type { SiteConfig } from "../../../features/archive/pages";
import { WeeklyIngest } from "../../../features/ingest/weekly-ingest";
import { RunReporter } from "../../../features/monitoring/report";
import { SesMailer, type Mailer } from "../../../features/newsletter/mailer";
import { WeeklySend } from "../../../features/newsletter/weekly-send";
import { turnstileVerifier } from "../../../features/signup/handler";
import type { Env } from "./env";

export interface App {
  site: SiteConfig;
  storage: Storage;
  mailer: Mailer;
  verifyHuman: (token: string, ip: string) => Promise<boolean>;
  ingest: WeeklyIngest;
  send: WeeklySend;
  reporter: RunReporter;
  stats: StatsDeps;
  metrics: MetricsSink;
}

export function buildApp(env: Env): App {
  const site: SiteConfig = {
    siteUrl: env.SITE_URL.replace(/\/$/, ""),
    basePath: env.BASE_PATH.replace(/\/$/, ""),
    turnstileSiteKey: env.TURNSTILE_SECRET ? env.TURNSTILE_SITE_KEY : "",
    ...(env.ANALYTICS_TOKEN ? { analyticsToken: env.ANALYTICS_TOKEN } : {}),
  };
  const sheets = new GoogleSheetsClient(env.SHEET_ID, JSON.parse(env.GOOGLE_SERVICE_ACCOUNT));
  const metrics: MetricsSink = env.METRICS ? new AnalyticsEngineSink(env.METRICS) : noMetrics;
  const storage = withMetrics(sheetStorage(sheets), metrics);
  const statsReader: StatsReader = new SheetStatsReader(sheets);
  const mailer = new SesMailer({
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    region: env.AWS_REGION,
    from: env.MAIL_FROM,
    ...(env.SES_CONFIGURATION_SET ? { configurationSet: env.SES_CONFIGURATION_SET } : {}),
  });
  return {
    site,
    storage,
    mailer,
    verifyHuman: env.TURNSTILE_SECRET ? turnstileVerifier(env.TURNSTILE_SECRET) : async () => true,
    ingest: new WeeklyIngest(storage, REGION_AREAS),
    send: new WeeklySend(storage, mailer, { siteUrl: site.siteUrl, mailingAddress: env.MAILING_ADDRESS, pauseMs: 100 }),
    reporter: new RunReporter(storage.runs, mailer, env.OWNER_EMAIL),
    metrics,
    stats: {
      site,
      reader: statsReader,
      access: { ...(env.ACCESS_TEAM_DOMAIN ? { teamDomain: env.ACCESS_TEAM_DOMAIN } : {}), ...(env.ACCESS_AUD ? { audience: env.ACCESS_AUD } : {}), allowedEmails: [env.OWNER_EMAIL] },
      cloudflare:
        env.CF_ANALYTICS_TOKEN && env.CF_ACCOUNT_ID && env.CF_WEB_ANALYTICS_SITE
          ? { token: env.CF_ANALYTICS_TOKEN, accountId: env.CF_ACCOUNT_ID, siteTag: env.CF_WEB_ANALYTICS_SITE, scripts: ["art-calls", "hello-world-dry-tooth-b7bb"] }
          : null,
      timezone: schedule.timezone,
    },
  };
}
