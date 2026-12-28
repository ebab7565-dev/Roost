# Roost full functionality readiness

Built, not launched commercially.

## Visible now
- Landing search stacks two rows tall on desktop.
- Collapsed search cards end at lease type and suburb; detail expands in place.
- Room Wanted is a separate social page with optional lifestyle profile,
  public or matched-only visibility, moderation, and replies inside Roost.
  Contact details are rejected/scrubbed; users share them later by choice.

## Monetisation built, switched off
- Every eighth search card can be a labelled promoted card inside normal
  card bounds. No popups. Ads must match filters, pass quality/freshness/
  rights checks, and never buy trust, hide warnings, or extend expiry.
- Auto-bid is a second-price auction with ceiling, daily cap and total cap.
- Listing promotion is $9.99/week, 1-12 weeks, no auto-renew, starts after
  moderation. Draft API exists; no payment is taken.
- Activation requires ROOST_ADS_ENABLED, ROOST_PROMOTIONS_ENABLED,
  ROOST_PAYMENTS_ENABLED, Stripe secret and webhook secret. Staging and
  public demo ignore all monetisation switches.

## Backend readiness
- Migration 0005 adds profiles, wanted replies, promotions, ad bids and
  impressions with RLS enabled. Hosted Postgres/Auth/Storage/Email still
  need Eb-approved accounts and spend before real users.
- Existing auth roles/guards, repository adapter, moderation queue, audit,
  rate limits, photo rights/moderation and email consent templates remain.
- Public demo stays read-only, noindex, non-commercial; write APIs return 403.

## Build-all pass (2026-12-28)
- `/heatmap`: every unexpired research listing pinned (expired checks hidden) on a real
  interactive Leaflet map with OpenStreetMap tiles (no API key; suburb/city
  labels from the tiles, zoom/pan, attribution shown). 25 exact-address pins (geocoded as
  publicly listed), 1560 approximate suburb pins spread around suburb
  centres; 523 show a publicly listed address/street. City + checked-date
  filters, rent-quintile legend, click pin for summary + Source link.
  Suburb median/range/n shown; change only where the same suburb has
  >=5 observations on each of two checked dates, labelled a sample shift
  between different listings. Checked dates are the only time axis.
- `/alerts`: local-first saved searches matched against the snapshot.
  Email alerts wait for hosted accounts/email approval; nothing is sent.
- Shortlist sharing (`?share=` ids only, never notes/contact) and
  enquiry-pack copy + download.
- `/operator`: aggregate dashboard + per-source permission status
  (all research-only, 0 publishable consented supply). No outreach.
- `/trust`: scam check, bond/lease checklist, report flow
  (browser-local + copied in the read-only demo).
- `/account`: accounts/DB/auth/photo/moderation readiness, real posting
  flow, local profile draft. No password collected; hosted services off.
- Room Wanted match counts now match against the research catalogue in
  staging/demo, with a link to matching places; replies stay in Roost.
- Migration 0006: alert subscriptions, shortlist shares, source
  permissions, price observations (checked history only), checklist
  progress — RLS enabled. Monetisation writes now also 403 in demo.
