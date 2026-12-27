# Nestegg staging preview

A private, free-tier preview of the real site for design review. It is
**not** a launch: no domain, no outreach, no spend. It now carries
real-source listing observations for Eb functional demonstration, so
Deployment Protection (Vercel Authentication, all deployments) is
REQUIRED and verified, not optional.

## Safety shape (enforced in code, not just settings)

- `NESTEGG_STAGING=1` is an explicit mode (`apps/web/lib/env.ts`), separate
  from production. Setting staging **and** `NESTEGG_PRODUCTION_MODE=1`
  together fails validation loudly.
- **Noindex everywhere**: `X-Robots-Tag: noindex, nofollow` header
  (`apps/web/next.config.mjs` + `apps/web/vercel.json`), robots.txt
  disallows all crawlers (`apps/web/app/robots.ts`), and page metadata
  carries `robots: noindex` outside production mode.
- **Nothing persists**: staging forces the in-memory repository whatever
  `NESTEGG_REPOSITORY` says. No database, no `DATABASE_URL`, no
  `AUTH_SECRET`, no secrets of any kind.
- **Dev moderation is forced off** in staging, even if
  `NESTEGG_ALLOW_DEV_MODERATION=1` is set by mistake.
- **Real-source observations, staging only**: factual observations from
  individual public pages with source/checked/confidence labels, shown
  only when `NESTEGG_STAGING=1` and never in production mode. Illustrative
  seed remains toggle-only and labelled. See docs/listings-refresh.md.
- Submissions on staging go to the in-memory store and vanish on
  redeploy/restart. Do not put real contact details into it.

## Deploy on Vercel (free Hobby tier, GitHub integration)

A Vercel connector exists in Muse but is not connected to Eb's account,
and creating/connecting an account in Eb's name is out of scope for the
agent. Either connect Vercel in Muse (Connectors → Vercel, or
https://agent.meta.ai/connectors/connect/vercel) and ask Muse to deploy
the staging preview, or do this one-time manual import (~2 min):

1. Go to vercel.com → **Add New → Project** → import `ebab7565-dev/Nestegg`
   (authorize the Vercel GitHub app for that repo only).
2. **Root Directory**: `apps/web`. Framework preset: Next.js (detected).
   `apps/web/vercel.json` already sets install/build commands for the
   monorepo and the noindex header.
3. **Environment variables** (Production + Preview, or Preview only if
   you prefer the production URL to stay unused):
   - `NESTEGG_STAGING` = `1`
   - `NESTEGG_REPOSITORY` = `memory` (belt-and-braces; staging forces it)
   - Do **not** set `NESTEGG_PRODUCTION_MODE`, `NESTEGG_ALLOW_DEV_MODERATION`,
     `DATABASE_URL` or `AUTH_SECRET`.
4. **Deploy**. Verify: home shows the photo hero; `/search?illustrative=1`
   shows the three labelled illustrative cards with real photos;
   `/robots.txt` disallows all; response headers include
   `X-Robots-Tag: noindex, nofollow`; `/moderate` queue stays disabled.
5. Required privacy: Vercel → Project → Settings → Deployment Protection
   → Vercel Authentication on ALL deployments. Verify unauthenticated
   requests redirect to SSO before sharing the URL.

Every push to `main` then redeploys the preview automatically; pull
requests get their own preview URLs.

## Alternatives

- **Netlify**: import the repo, base directory `apps/web`, build command
  `cd ../.. && npm run build`, publish directory `.next` with the Next.js
  runtime plugin, same env vars, and add an `X-Robots-Tag` header rule.
- **Cloudflare Pages**: Next.js support needs the `@cloudflare/next-on-pages`
  adapter; more moving parts, not recommended for this preview.

## Before any real launch (not staging)

Remove/ignore `vercel.json`'s noindex header, set
`NESTEGG_PRODUCTION_MODE=1` with real `DATABASE_URL`/`AUTH_SECRET` in
hosting secrets, wire the Postgres adapter, moderator auth, and legal
pages. None of that is approved or configured by this staging setup.
