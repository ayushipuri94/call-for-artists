/**
 * Composition root: the only place that picks concrete implementations (Google Sheet, Amazon SES,
 * Turnstile) and hands them to the features. Everything else depends on interfaces.
 */
import { REGION_AREAS } from "../../../shared/config/regions";
import { GoogleSheetsClient } from "../../../shared/sheets/client";
import type { Storage } from "../../../shared/storage/ports";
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
  };
}
