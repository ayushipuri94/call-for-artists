/** Settings and secrets the Worker reads (see wrangler.toml and docs/SETUP.md). */
import type { AnalyticsEngineDataset } from "../../../features/analytics/metrics-sink";

export interface Env {
  SHEET_ID: string;
  GOOGLE_SERVICE_ACCOUNT: string; // secret: the JSON key
  SITE_URL: string; // https://ayushidrawsablank.com/calls-for-artists
  BASE_PATH: string; // /calls-for-artists ("" if on its own domain)
  TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET?: string; // secret; without it, only the hidden honeypot field guards the form
  ANALYTICS_TOKEN?: string;
  AWS_ACCESS_KEY_ID: string; // secret
  AWS_SECRET_ACCESS_KEY: string; // secret
  AWS_REGION: string; // us-west-2
  MAIL_FROM: string; // "Art Calls in your city! <calls@ayushidrawsablank.com>"
  MAILING_ADDRESS: string; // required in every email by CAN-SPAM
  OWNER_EMAIL: string; // where alerts go
  SES_CONFIGURATION_SET?: string;
  /** Workers Analytics Engine dataset "art_calls": business events for Cloudflare's dashboards. */
  METRICS?: AnalyticsEngineDataset;
  /** Private stats page (/stats). Locked until Cloudflare Access is set up for it. */
  ACCESS_TEAM_DOMAIN?: string; // "ayushidrawsablank.cloudflareaccess.com"
  ACCESS_AUD?: string; // the Access application's audience tag
  CF_ACCOUNT_ID?: string;
  CF_WEB_ANALYTICS_SITE?: string; // Web Analytics site tag
  CF_ANALYTICS_TOKEN?: string; // secret: Cloudflare API token with "Account Analytics: Read"
}
