# Art Calls in your city!

A weekly email of open calls for artists near you, by Ayushi Draws a Blank.
Launching for Seattle and Vancouver.

**Design doc:** https://claude.ai/artifact/No2gNeZwgPmcTXXJMmHZSd  
**Website preview** (this week's real calls, signup not live yet): https://claude.ai/artifact/SPpyZ6vwoR6BkAnWBvG4Du  
**Live site:** https://ayushipuri94.github.io/call-for-artists/ (GitHub Pages, rebuilt with `pnpm build:static`; email signup turns on once the Worker is deployed, see [docs/SETUP.md](docs/SETUP.md))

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

## Layout
Organized by feature. Each folder in `features/` owns its logic, routes, jobs and tests. `apps/worker` is the one entry point that wires them together; `shared/` holds types, config and the Sheets client.

| Folder | What it does |
| --- | --- |
| features/signup | Signup form + API |
| features/unsubscribe | One-click unsubscribe |
| features/collect | Source list + Muse instructions |
| features/ingest | Validate, dedup, store |
| features/curate | Match + rank |
| features/newsletter | Template, build, send |
| features/archive | Website pages, sitemap, SEO |
| features/analytics | Visits, signups, opens, clicks |
| features/monitoring | Run log + alerts |

The Muse hand-off contract is `shared/types/opportunity.ts`.

## Look and feel
All styling lives in `shared/brand/`:
- `theme.ts`: colours, fonts, names. Change a colour here and the website and email both follow.
- `doodles.ts`: the hand-drawn doodles and where they sit around the page. Add a doodle by adding its paths, then placing it in `SCATTER`.

The website draws the doodles live as SVG. The email uses two doodle strips drawn into PNGs (email apps can't show live SVG). After changing doodles or colours, run `pnpm render:email-art` to redraw them.
