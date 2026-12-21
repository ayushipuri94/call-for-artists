/**
 * Email this week's issue to ONE address (yours), using the real Sheet and SES. Records nothing.
 *   pnpm send:test you@example.com
 * Needs: SHEET_ID, GOOGLE_SERVICE_ACCOUNT (path to key), AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY,
 *        AWS_REGION, MAIL_FROM, MAILING_ADDRESS, SITE_URL
 */
import { schedule } from "../../shared/config/schedule";
import { todayIn } from "../../shared/dates";
import { storageFromArgs } from "../../shared/storage/load";
import { SesMailer } from "./mailer";
import { WeeklySend } from "./weekly-send";

const to = process.argv[2];
const env = process.env;
const missing = ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_REGION", "MAIL_FROM", "MAILING_ADDRESS", "SITE_URL"].filter((k) => !env[k]);
if (!to || to.startsWith("--") || missing.length) {
  console.error(`Usage: pnpm send:test you@example.com\nMissing env: ${missing.join(", ") || "none"}`);
  process.exit(1);
}
const { storage } = storageFromArgs(process.argv);
const mailer = new SesMailer({ accessKeyId: env.AWS_ACCESS_KEY_ID!, secretAccessKey: env.AWS_SECRET_ACCESS_KEY!, region: env.AWS_REGION!, from: env.MAIL_FROM! });
const reports = await new WeeklySend(storage, mailer, { siteUrl: env.SITE_URL!, mailingAddress: env.MAILING_ADDRESS! }).run({
  sendDate: todayIn(schedule.timezone), now: () => new Date().toISOString(), onlyTo: to,
});
for (const r of reports) console.log(`${r.issue.id}: ${r.issue.picks.length} calls -> ${r.sent ? "sent" : "not sent"} ${r.failed.map((f) => f.error).join("; ")}`);
