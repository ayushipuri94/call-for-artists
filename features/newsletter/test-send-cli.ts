/**
 * Email this week's issue to ONE address (yours), using the real Sheet and SES. Marks nothing as sent.
 *   pnpm send:test you@example.com
 * Needs: SHEET_ID, GOOGLE_SERVICE_ACCOUNT (path to key), AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY,
 *        AWS_REGION, MAIL_FROM, MAILING_ADDRESS, SITE_URL
 */
import { readFileSync } from "node:fs";
import { schedule } from "../../shared/config/schedule";
import { GoogleSheetsClient } from "../../shared/sheets/client";
import { SheetSubscriberStore } from "../signup/store";
import { SesMailer } from "./mailer";
import { runWeeklySend } from "./send";

const to = process.argv[2];
const env = process.env;
const need = ["SHEET_ID", "GOOGLE_SERVICE_ACCOUNT", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_REGION", "MAIL_FROM", "MAILING_ADDRESS", "SITE_URL"];
const missing = need.filter((k) => !env[k]);
if (!to || missing.length) {
  console.error(`Usage: pnpm send:test you@example.com\nMissing env: ${missing.join(", ") || "none"}`);
  process.exit(1);
}
const sheets = new GoogleSheetsClient(env.SHEET_ID!, JSON.parse(readFileSync(env.GOOGLE_SERVICE_ACCOUNT!, "utf8")));
const mailer = new SesMailer({ accessKeyId: env.AWS_ACCESS_KEY_ID!, secretAccessKey: env.AWS_SECRET_ACCESS_KEY!, region: env.AWS_REGION!, from: env.MAIL_FROM! });
const today = new Intl.DateTimeFormat("en-CA", { timeZone: schedule.timezone }).format(new Date());
const reports = await runWeeklySend(sheets, new SheetSubscriberStore(sheets), mailer, {
  sendDate: today, siteUrl: env.SITE_URL!, mailingAddress: env.MAILING_ADDRESS!, now: () => new Date().toISOString(), onlyTo: to,
});
for (const r of reports) console.log(`${r.issue.id}: ${r.issue.picks.length} calls -> ${r.sent ? "sent" : "not sent"} ${r.failed.map((f) => f.error).join("; ")}`);
