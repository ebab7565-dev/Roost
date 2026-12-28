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
