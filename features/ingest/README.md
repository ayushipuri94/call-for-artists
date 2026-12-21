# ingest

Validates, cleans and dedups Muse's Inbox rows. Pure logic in `ingest.ts` (runs in Node or a Cloudflare Worker); tests in `ingest.test.ts`.

What it checks
- Required columns present and well-formed (schema in `shared/types/opportunity.ts`)
- Deadline is a real YYYY-MM-DD date and hasn't passed
- URL parses; hosts not on the source list are kept but flagged
- Duplicates: same cleaned URL, or same organization + title + deadline (catches one call posted on two sites)

Try Muse's output locally
1. In Google Sheets, open the Inbox tab, then File > Download > Comma-separated values.
2. `pnpm install` then `pnpm ingest:local ~/Downloads/Inbox.csv`
3. Read the summary, then `out/accepted.json` and `out/rejected.csv`.

Try it now with the sample: `pnpm ingest:local features/ingest/sample-inbox.csv`

Next: a Sheets API reader so the Monday Worker pulls rows directly.
