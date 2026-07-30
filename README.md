# Wuhan Fantasy Football Club — League History

A shared, database-backed history dashboard for the Wuhan Fantasy Football
Club Sleeper league (2020–present). Built with Next.js + Postgres, meant to
be deployed to Vercel and shared as a public link with leaguemates.

Phase 1 scope (this build): all-time standings, season detail, manager
profiles with head-to-head records, and a records book — all team-level.
Transactions/trades (Phase 2) and draft/player-level analysis (Phase 3) are
intentionally not included yet. See `sleeper-dashboard-design.md` for the
full design doc this was built from.

## How it works

Data is pulled from the [Sleeper API](https://docs.sleeper.com) (read-only,
no key needed) and stored in Postgres. The league chain is *discovered*, not
hardcoded — Sleeper issues a new `league_id` every season and links it back
to the previous one, and the ingestion script walks that chain forward from
a known 2020 root league. This is also what correctly skips an orphaned
duplicate 2023 league that exists in Sleeper's records (see the design doc
for the story there).

Final season placements (1st, 2nd, 3rd, ...) are derived at ingest time from
the playoff bracket. Teams that made the playoffs get their placement from
the bracket's placement games; teams that missed the playoffs are ranked
below that by regular-season record. This is a reasonable approximation —
if your league also runs a "toilet bowl" losers bracket that should
determine lower placements, that's not accounted for yet.

Pages are server-rendered on every request directly from Postgres (`export
const dynamic = "force-dynamic"`), rather than statically generated at
build time. At this scale (one 14-team league) that's simpler and always
fresh, with no cache-invalidation to think about.

## Local development

```
npm install
cp .env.example .env
npm run ingest   # pulls real data from Sleeper into a local file-backed DB
npm run dev
```

`DATABASE_URL=file:./local.db` in `.env.example` uses
[PGlite](https://pglite.dev) — a real Postgres engine compiled to WASM,
running embedded in a local file. No server to install, no Docker. This is
what `src/db/client.ts` picks automatically whenever `DATABASE_URL` starts
with `file:`; any other value is treated as a normal Postgres connection
string (via `postgres.js`) for production. The schema is auto-migrated the
first time anything connects to a local `file:` database, so there's no
separate migrate step for local dev — `npm run ingest` on a fresh clone
just works.

`npm run db:studio` opens Drizzle Studio against whichever database
`DATABASE_URL` points at, if you want to browse the tables directly.

## Deploying

1. Push this repo to GitHub.
2. Create a new Vercel project from that repo.
3. In the Vercel project, add a Postgres database via the Storage tab (Neon-backed). This sets `DATABASE_URL` (or a similarly-named var — check what it's called and set/alias it to `DATABASE_URL`) automatically.
4. Set a `CRON_SECRET` environment variable to any random string.
5. Run the schema migration against the new database: `DATABASE_URL=<your Neon url> npm run db:push`.
6. Run the first real ingest: `DATABASE_URL=<your Neon url> npm run ingest`. This takes a few minutes since it pulls all 6 seasons, week by week.
7. Deploy. `vercel.json` already configures a Cron Job that hits `/api/cron/refresh` (protected by `CRON_SECRET`) twice a week to keep the data current — adjust the schedule in `vercel.json` as you like.

The site itself needs no login — it's a public link, meant to be shared
directly with leaguemates.

## Project layout

- `src/db/schema.ts` — Drizzle schema (managers, league_seasons, rosters, matchups, playoff_results).
- `src/db/client.ts` — picks Postgres (prod) or PGlite (local `file:` dev) based on `DATABASE_URL`.
- `src/lib/sleeper.ts` — thin Sleeper API client.
- `src/lib/ingest.ts` — chain discovery + per-season ingestion, shared by the CLI and the cron route.
- `src/lib/stats.ts` — all query/aggregation logic for the pages (career stats, head-to-head, records).
- `src/app/*` — the actual pages (App Router).
- `scripts/ingest.ts` — CLI wrapper (`npm run ingest`).
- `scripts/verify.ts` — an integration check that exercises the real ingestion + placement logic against captured real Sleeper API responses, without hitting the network. Run with `npx tsx scripts/verify.ts`.

## Known gaps / next steps

Trades and waiver activity (Phase 2), draft history and player-level "which
picks won the league" analysis (Phase 3) are the natural next additions —
see the design doc for the planned schema and pages. The 32-team side
league from 2021–2022 is intentionally excluded from this build.
