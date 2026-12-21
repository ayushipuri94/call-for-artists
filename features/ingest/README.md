# ingest

The Monday job. Moves every row out of the Inbox tab:
- good rows -> **Calls** tab (the permanent inventory). New calls are added; calls found again just get `last_seen` bumped.
- bad rows -> **Rejects** tab, with the reason
- the Inbox ends up empty for next Sunday

It also marks calls past their deadline as `expired`. Calls and Rejects are written before Inbox rows are deleted, so a crash part-way is safe to re-run.

Files
- `ingest.ts`: validate, clean, dedup (pure logic, works in Node or a Worker)
- `weekly-ingest.ts`: `WeeklyIngest`, the Monday job (works with any storage that implements the interfaces)
- `sheet-cli.ts`: run it from your laptop

Run it
```
SHEET_ID=1l8eQrPz8uFbjohj4YFgYOtNmFtaiBwJCirjyiBfPDYc GOOGLE_SERVICE_ACCOUNT=key.json pnpm ingest:sheet --dry-run
```
Drop `--dry-run` to actually move rows. Prints each region's issue preview (top N from `shared/config/schedule.ts`).

Needs a Google service account with edit access to the Sheet (one-time setup, see the root README).
