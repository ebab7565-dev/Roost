# Roost go-live runbook (built, switch-gated)

Demo stays read-only/noindex/non-commercial until every gate below is
explicitly approved. Code cannot create consented supply, photo rights,
users, fills, legal clearance or revenue.

## Built now
- Posting, Room Wanted + replies, moderation, expiry/reconfirm, reports.
- Alert subscriptions (consent + unsubscribe token), matching, email outbox
  queue with dedupe/retry/suppression; sends only via approved provider.
- Masked relay threads/messages, contact scrubbing, moderation/block.
- Provider adapters (Supabase Auth/Storage, email HTTPS), Stripe checkout +
  webhook verification, idempotent payment-event application, promotion
  activation/refund/expiry. All fail-closed in demo/staging.
- Privacy-first analytics allowlist, consent-gated, no PII/free text.
- Migrations 0001–0008, RLS on 36 tables, `/api/health`, `/launch`,
  `/privacy`, `/terms`, daily jobs endpoint (cron secret), worker job list.
- Legal/union/accelerator drafts in `docs/launch/` (draft, not advice).

## Exact Eb approvals / accounts / spend to switch live
1. Legal identity: legal sender name, ABN if applicable, entity choice.
2. Name: trademark clearance for Roost or rename; domain purchase if chosen.
3. Legal review: privacy, terms, estate-agent boundary, discrimination,
   Spam Act basis per outreach batch, photo/data rights. Lawyer spend TBC.
4. Hosted accounts in Eb's name: Supabase (Postgres/Auth/Storage, Sydney
   region), email provider (e.g. Resend), Vercel commercial plan or move,
   Stripe account + tax/bank details, analytics sink if wanted, Sentry.
   Spend: obtain quotes first; free tiers may cover pilot, commercial
   hosting/domain/email/Stripe fees are Eb-approved line items.
5. Secrets set in hosting only (names in `.env.example`): DATABASE_URL,
   AUTH_SECRET, SUPABASE_*, STORAGE_BUCKET, EMAIL_*, STRIPE_*,
   ROOST_CRON_SECRET. Never in chat or git.
6. Apply migrations 0001–0008 to hosted Postgres, add owner RLS policies
   with real auth roles, backup + restore test, moderator/admin accounts.
7. Consented supply: approve exact outreach drafts/recipients per batch
   (Wave 0 operators, Clayton posters), record written YES scope/expiry,
   import approved photos only, then set ROOST_PHOTO_IMPORT_ENABLED=1.
8. Switches, in order: production mode + repository, auth/storage/email,
   analytics consent, daily cron, then payments/promotions/ads only after
   enquiry value is proven (ROOST_PAYMENTS_ENABLED, ROOST_PROMOTIONS_ENABLED,
   ROOST_ADS_ENABLED + Stripe webhook). Remove noindex only as a separate
   explicit SEO decision.
9. Union/accelerator: teammate intros, exact materials approved before
   sending, comp/vesting written before equity promises.

## Verify before launch
npm test, lint, typecheck, check:migrations, build; staging smoke with
real auth roles; moderation SLA; takedown monitored; scam/report drill;
backup restore; payment test-mode checkout + webhook + refund; email
consent/unsubscribe test; expiry/reconfirm job run.
