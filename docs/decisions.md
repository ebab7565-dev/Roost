# Decisions
- 2026-12-28 multi-city expansion at Eb's explicit request after agent debate.
  Debate verdict (both agents): do not expand yet — freshness, trust and
  shortlist quality first; a thin five-city catalogue risks looking emptier
  and staler than a deep Melbourne one. Eb chose expansion anyway, so the
  top feasible trust/freshness/shortlist features shipped alongside: checked
  + recheck-by dates, source-checked vs poster-confirmed trust tiers,
  report gone/wrong-price (local-only in the read-only demo, honestly
  labelled), price-outlier caution with sample size, arrangement/bond
  labels, dealbreaker filters (true cost, commute, date, furnished, ensuite,
  bills — unknown never passes), enquiry pack + shortlist notes, honest
  city-photo/source handoff, new-since-last-visit (local). Gate that still
  stands: no public launch or marketing of new cities until each has
  consented/licensed supply or a recheck loop that keeps listings inside
  their expiry window; Deep research later on 2026-12-28 took each new city to Melbourne-level
  depth. Counts: Melbourne 300, Sydney 317, Brisbane 329,
  Perth 300, Adelaide 304, checked 27–28 Dec 2026.
- 2026-12-27 Roost name/logo working assets; UniRes rejected (Yugo formerly UniRes; UniRes reservation software).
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
