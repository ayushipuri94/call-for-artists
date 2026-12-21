# Going live: one-time setup

Everything runs in one Cloudflare Worker, with the Google Sheet as the database and Amazon SES for email.
Cost at launch: about $1–2/month (domain + SES).

## 1. Google service account (lets the code read and write the Sheet)
1. console.cloud.google.com → create a project, e.g. `art-calls`.
2. APIs & Services → Enable APIs → **Google Sheets API**.
3. IAM & Admin → Service accounts → Create, e.g. `art-calls-bot`. No roles needed.
4. Open it → Keys → Add key → JSON. Save the file somewhere safe (never commit it).
5. Open the Sheet → Share → paste the service account's email (`...@...iam.gserviceaccount.com`) → **Editor**.

Try it from your laptop (changes nothing):
```
SHEET_ID=1l8eQrPz8uFbjohj4YFgYOtNmFtaiBwJCirjyiBfPDYc GOOGLE_SERVICE_ACCOUNT=~/keys/art-calls.json pnpm ingest:sheet --dry-run
```

## 2. Amazon SES (sends the email)
1. SES console (us-west-2) → Identities → Create identity → **Domain** `ayushidrawsablank.com`. Add the DKIM CNAME records it shows to your DNS.
2. Also add to DNS: SPF `v=spf1 include:amazonses.com ~all` and DMARC `_dmarc` TXT `v=DMARC1; p=none; rua=mailto:you@...`.
3. **Request production access** (new accounts can only email verified addresses, 200/day). Say it's an opt-in weekly newsletter with one-click unsubscribe.
4. IAM → create a user with only `ses:SendEmail` permission → create access keys.
5. Get a mailing address for the email footer (a PO box or virtual mailbox; US law requires one in every email).

Send yourself this week's issue:
```
SHEET_ID=... GOOGLE_SERVICE_ACCOUNT=... AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=... AWS_REGION=us-west-2 \
MAIL_FROM="Art Calls in your city! <calls@ayushidrawsablank.com>" MAILING_ADDRESS="PO Box ..." \
SITE_URL=https://art-calls.YOU.workers.dev pnpm send:test you@gmail.com
```

## 3. Cloudflare (website + Monday jobs)
1. `npx wrangler login`
2. Turnstile (bot check): dashboard → Turnstile → Add widget → copy the **site key** and **secret**.
3. Web Analytics: dashboard → Web Analytics → Add site → copy the **token** (visitors, page views, time on page; no cookies, so no banner).
4. Edit `apps/worker/wrangler.toml`: `SITE_URL`, `TURNSTILE_SITE_KEY`, `MAILING_ADDRESS`, and add `ANALYTICS_TOKEN = "..."`.
5. Secrets:
   ```
   npx wrangler secret put GOOGLE_SERVICE_ACCOUNT -c apps/worker/wrangler.toml   # paste the whole JSON key
   npx wrangler secret put TURNSTILE_SECRET -c apps/worker/wrangler.toml
   npx wrangler secret put AWS_ACCESS_KEY_ID -c apps/worker/wrangler.toml
   npx wrangler secret put AWS_SECRET_ACCESS_KEY -c apps/worker/wrangler.toml
   ```
6. `pnpm deploy`. The site is live at `https://art-calls.<you>.workers.dev`, and the Monday jobs are scheduled.

## 4. Later: serve it at ayushidrawsablank.com/calls-for-artists
Move the domain's DNS to Cloudflare, set `BASE_PATH = "/calls-for-artists"` and `SITE_URL` to match, and add a route:
`routes = [{ pattern = "ayushidrawsablank.com/calls-for-artists*", zone_name = "ayushidrawsablank.com" }]`.
Then submit `.../calls-for-artists/sitemap.xml` in Google Search Console.

## What happens every week
| When (Pacific) | What | Where to look |
| --- | --- | --- |
| Sunday evening | Muse adds new calls | Inbox tab |
| Monday 6 am | Inbox → Calls / Rejects; expired calls marked | Calls, Rejects, Runs tabs; email to you if the Inbox was empty or it failed |
| Monday 9 am | Top 10 per region emailed | Sends, Issues, Runs tabs; summary email to you |
| Any time | Signups, clicks, unsubscribes | Subscribers, Events tabs; Cloudflare Web Analytics |
