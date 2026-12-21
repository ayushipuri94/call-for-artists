# Art Calls in your city!

A weekly email of open calls for artists near you, by Ayushi Draws a Blank.
Launching for Seattle and Vancouver.

**Design doc:** https://claude.ai/artifact/No2gNeZwgPmcTXXJMmHZSd  
**Website preview** (this week's real calls, signup not live yet): https://claude.ai/artifact/SPpyZ6vwoR6BkAnWBvG4Du  
**Live site:** https://ayushidrawsablank.com/calls-for-artists/ (GitHub Pages, rebuilt with `pnpm build:static`; email signup turns on once the Worker is deployed, see [docs/SETUP.md](docs/SETUP.md))

## How it works
Muse finds calls on Sunday evening and writes them to the Inbox tab of the Google Sheet. On Monday at 6 am PT a Cloudflare Worker moves them into the permanent Calls tab (deduped, expired ones marked). At 9 am it picks the top 10 per region from all open, unsent calls (free entry first, then soonest deadline) and emails subscribers. The same Worker serves the website: signup, region pages, unsubscribe, click tracking.

**Going live:** see [docs/SETUP.md](docs/SETUP.md).

| Command | What it does |
| --- | --- |
| `pnpm test` | All tests |
| `pnpm typecheck` | Type-check, including the Worker |
| `pnpm ingest:sheet --dry-run` | Preview Monday's ingest + this week's picks on the real Sheet |
| `pnpm preview --from-json dump.json` | Render the email and region pages to `out/` |
| `pnpm send:test you@x.com` | Email this week's issue to just you |
| `pnpm deploy` | Deploy the Worker |

## How the code is organized

Three layers, each depending only on the one below it through interfaces:

```
apps/worker/            entry point: wires everything together, nothing else
  src/container.ts      the ONLY place that picks Google Sheets / Amazon SES / Turnstile
  src/routes.ts         route table: add a page = add a route
  src/scheduler.ts      Monday jobs (DST-safe)
features/               what the product does, one folder per feature
  ingest/               WeeklyIngest: Inbox -> Calls / Rejects (pure rules in ingest.ts)
  curate/               picking each week's issue; callView = how a call is described
  newsletter/           WeeklySend, email template, mailer (SES)
  archive/              website: ui/styles, ui/layout, ui/components, pages
  signup/ unsubscribe/  forms and handlers
  monitoring/           RunReporter: run log + alert emails
shared/                 used by everything
  config/regions.ts     EVERY city lives here (labels, areas, tab colour)
  config/schedule.ts    times, top N per city, skip window
  brand/                theme (colours, fonts, copy), doodles, icon
  storage/ports.ts      storage interfaces: CallRepository, Inbox, SendLog, ...
  storage/sheets/       the Google Sheet implementation of those interfaces
```

**Add a city:** add an entry to `shared/config/regions.ts`, add its sites to the Sources tab, and add its area to Muse's rules in the Read me tab. The tab, city page, signup button, sitemap, email and Monday jobs pick it up automatically.

**Move off the Sheet later:** write new classes for the interfaces in `shared/storage/ports.ts` (e.g. D1) and switch `container.ts` to them. No feature code changes.

**Tests:** `pnpm test` runs 30 tests on an in-memory Sheet, including "every page uses the same layout and wallpaper" and "the website and email describe a call with the same words".

## Look and feel
All styling lives in `shared/brand/`:
- `theme.ts`: colours, fonts, names. Change a colour here and the website and email both follow.
- `doodles.ts`: the hand-drawn doodles and where they sit around the page. Add a doodle by adding its paths, then placing it in `SCATTER`.

The website draws the doodles live as SVG. The email uses two doodle strips drawn into PNGs (email apps can't show live SVG). After changing doodles or colours, run `pnpm render:email-art` to redraw them.
