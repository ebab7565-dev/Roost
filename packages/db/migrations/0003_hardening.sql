-- Nestegg Phase 1 hardening: wanted-post moderation, unified reports, enquiry
-- scrub flag. No hosted database is provisioned by this repo; apply only to
-- an Eb-approved Postgres (Sydney) with backups, after RLS policy tests.
-- Wanted posts are now held for moderation like listings: default flips from
-- 'published' to 'pending_moderation' and the public-read policy below only
-- ever exposes approved, unexpired posts.
alter table wanted_posts alter column status set default 'pending_moderation';
alter table wanted_posts add column if not exists report_count int not null default 0;
alter table wanted_posts add column if not exists household_pref text;
alter table wanted_posts add column if not exists lease_weeks int;
alter table wanted_posts add column if not exists max_true_cost numeric;
alter table wanted_posts add column if not exists created_at timestamptz not null default now();
do $$ begin
  alter table wanted_posts add constraint wanted_status_check
    check (status in ('pending_moderation','published','rejected','changes_requested','expired','removed'));
exception when duplicate_object then null; end $$;
create index if not exists wanted_search_idx on wanted_posts (status, campus_slug, expires_at);

-- Reports can target a listing or a wanted post. listing_id becomes nullable;
-- target_type/target_id carry the unified reference. Reasons are scrubbed of
-- contact details by the application before storage.
alter table reports alter column listing_id drop not null;
alter table reports add column if not exists target_type text not null default 'listing';
alter table reports add column if not exists target_id uuid;
do $$ begin
  alter table reports add constraint reports_target_type_check
    check (target_type in ('listing','wanted'));
exception when duplicate_object then null; end $$;

-- Enquiry bodies are scrubbed of contact details before storage so the relay
-- cannot be bypassed; record when that happened for moderation review.
alter table enquiries add column if not exists contact_details_scrubbed boolean not null default false;

-- RLS on every table (idempotent repeat of 0002 so this migration is safe to
-- audit standalone). Public reads stay limited to approved listings/wanted.
do $$
declare t text;
begin
  foreach t in array array['campuses','users','sources','raw_observations','listings','photos',
    'shortlists','saved_searches','alert_consents','wanted_posts','reports','moderation_actions',
    'audit_log','partners','partner_feeds','feed_runs','commute_cache','poster_contacts',
    'enquiries','reconfirm_tokens']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;
drop policy if exists wanted_public_read on wanted_posts;
create policy wanted_public_read on wanted_posts for select
  using (status = 'published' and (expires_at is null or expires_at > now()));
-- No public policies for poster_contacts, enquiries, reconfirm_tokens,
-- audit_log, moderation_actions, reports or raw_observations: service role
-- only, server-side. Owner/moderator policies land with auth, before launch.
