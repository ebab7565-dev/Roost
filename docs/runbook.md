# Runbook (Phase 1 local)
Run: npm install; npm test; npm run lint; npm run typecheck;
npm run check:migrations; npm run build; npm run dev.
Visual check: NESTEGG_ALLOW_DEV_MODERATION=1 npm run dev, then
CHROME_BIN=/path/to/chrome node scripts/screenshots.mjs <outDir> <baseUrl>
(desktop+mobile, fails on horizontal overflow; see script header for
fetching a headless shell outside the repo).
Loop check: post at /post, approve at /moderate, find it at /search, shortlist
and compare at /shortlist, wanted board at /wanted, relay capture at /capture.
Dev store: apps/web/.nestegg-dev/store.json (delete to reset; override with
NESTEGG_DEV_STORE). Set NESTEGG_PRODUCTION_MODE=1 to force illustrative seed off
and dev moderation off — note it also fails loud unless DATABASE_URL and
AUTH_SECRET are set, and selects the Postgres stub adapter, so it is a
launch-readiness tripwire, not a local preview mode.
Incidents later: scam report -> demote listing, preserve audit log, notify Eb;
rights complaint -> hide listing, check provenance/licence; DB/security ->
rotate secrets, check RLS tests, restore from backup. No launch without backup
restore test, privacy/terms approval, moderator auth, and Eb merge/publish approval.
