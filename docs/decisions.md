# Decisions
- 2026-12-27 Nestegg name/logo working assets; UniRes rejected (Yugo formerly UniRes; UniRes reservation software).
- Monash Clayton atomic segment first.
- Supply: direct/semester turnover shopfront, consented capture/open-data engine, partner feeds plug-in. No scraping.
- Homepage Photo variant, "Find student housing.", four-field search, short scroll.
- CI workflow added by Eb on main; agent snapshots exclude .github/workflows/*.
- Phase 1 hardening (Eb standing coding permission; merge pre-approved after
  green CI + critic pass): wanted posts moderated like listings, contact
  scrubbing/rejection, per-listing enquiry rate limits, real ESLint, API
  integration tests (Playwright deliberately not added — browser download,
  no CI browser step; CDP screenshot script instead), GTFS-ready fixture PT
  model, env/auth/repository readiness code, migration checker. Hosting,
  accounts, spend, outreach, deployment and legal still need Eb approval.
- Phase 1 (Eb approved build + discovery): smallest real local loop, dev file
  persistence behind repository interface, no hosted accounts/spend/outreach,
  draft PR only. Expiry 7 days rooms/sublets, 14 days others.
