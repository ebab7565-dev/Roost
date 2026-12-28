# Roost public demo

Eb approved a public, non-commercial demonstration on Vercel Hobby on
2026-12-27. This is not a commercial launch.

## Configuration

- `NESTEGG_PUBLIC_DEMO=1`
- `NESTEGG_REPOSITORY=memory`
- Do not set `NESTEGG_PRODUCTION_MODE`, `NESTEGG_ALLOW_DEV_MODERATION`,
  `DATABASE_URL` or `AUTH_SECRET`.
- Vercel Deployment Protection / SSO is off so the demo link opens publicly.
- `X-Robots-Tag: noindex, nofollow`, robots.txt disallow-all and page metadata
  remain intentional until Eb explicitly approves SEO/indexing.

## Demo guardrails in code

- 1585 research observations in catalogue (expired checks hidden from search/heatmap) (Melbourne 308, Sydney 317, Brisbane 338, Perth 313, Adelaide 309; checked 27–28 Dec 2026) are labelled as research/demo, with source name,
  source link, checked date, confidence, stale/expiry labels and exact address
  only where publicly listed.
- Neighbourhood photos are licensed and labelled illustrative; listing photos
  are not copied or hotlinked. “View listing photographs” opens the source.
- No payments or promoted purchase; the promoted prototype is hidden in demo.
- Listing, wanted, capture, enquiry, report and reconfirm write APIs return
  403 in public demo mode. Admin and dev moderation stay unavailable.
- In-memory store only; shortlist/compare stay in the visitor's browser.

## Before commercial launch

1. Replace research observations with direct, consented or licensed supply.
2. Add a monitored takedown/correction contact and operator identity.
3. Legal review: privacy, terms, consumer law, discrimination fields,
   estate-agent boundary, source terms and photo rights.
4. Trademark/domain clearance for Roost; bought or consented photography.
5. Hosted database/auth/email/storage, moderator auth, backups and audit.
6. Real PTV GTFS commute data and a scheduled freshness/recheck operation.
7. Move off Vercel Hobby or upgrade: Hobby is for non-commercial use, so do
   not charge promoted fees or run the business on the free demo deployment.
8. Decide explicitly whether to remove noindex and launch SEO.
