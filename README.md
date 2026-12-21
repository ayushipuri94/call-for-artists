# Art Calls in your city!

A weekly email of open calls for artists near you, by Ayushi Draws a Blank.
Launching for Seattle and Vancouver.

**Design doc:** https://claude.ai/artifact/No2gNeZwgPmcTXXJMmHZSd

## How it works
Muse finds calls on Sunday evening and writes them to a Google Sheet. On Monday a Cloudflare Worker validates and dedups them, picks the top 5 per region (free entry first, then soonest deadline) and emails subscribers at 9 am PT.

## Layout
Organized by feature. Each folder in `features/` owns its logic, routes, jobs and tests. `apps/` are thin entry points; `shared/` holds types, config and the database client.

| Folder | What it does |
| --- | --- |
| features/signup | Signup form + API |
| features/unsubscribe | One-click unsubscribe |
| features/collect | Source list + Muse instructions |
| features/ingest | Validate, dedup, store |
| features/curate | Match + rank |
| features/newsletter | Template, build, send |
| features/archive | Region and issue pages, SEO |
| features/analytics | Visits, signups, opens, clicks |
| features/monitoring | Run log + alerts |

The Muse hand-off contract is `shared/types/opportunity.ts`.
