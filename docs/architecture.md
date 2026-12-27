# Architecture
Next.js TypeScript web, Node worker, Postgres, object storage, email provider.
One canonical listing model, three intake routes (direct, consented capture,
partner feed), one moderation/freshness engine. Private capture is separated in
schema and rights status, not just UI. RLS enabled on every hosted table and
tested; service key server-only. Commute precomputed listing x campus; until real PTV GTFS (CC BY 4.0 with
attribution, Phase 2) a GTFS-shaped fixture timetable for the Clayton
corridors drives walk + wait (headway/2, capped) + ride estimates, labelled
as estimates in the UI. Repository adapters: dev JSON (local only), memory
(tests), Postgres stub throwing not-configured; env validation fails loud in
production mode; session/role guards exist ahead of an auth provider. See NESTEGG_BUILD_PLAN in workspace.
