-- Nestegg Phase 1: direct MVP tables + RLS. No hosted database is provisioned by
-- this repo; apply only to an Eb-approved Postgres (Sydney) with backups.
-- Invariant: private_capture can never be published (check constraint + RLS).
alter type listing_status add value if not exists 'changes_requested';
alter type listing_status add value if not exists 'private';
alter table listings add column if not exists description text;
alter table listings add column if not exists right_to_list_declared boolean not null default false;
alter table listings add column if not exists risk_flags text[] not null default '{}';
alter table listings add column if not exists duplicate_of uuid references listings(id);
alter table listings add column if not exists expires_at timestamptz;
alter table listings add column if not exists report_count int not null default 0;
alter table listings add column if not exists illustrative boolean not null default false;
-- Poster contact is relay-only: stored apart from the public listing row.
create table if not exists poster_contacts (
  listing_id uuid primary key references listings(id), contact_email text not null,
  created_at timestamptz not null default now());
create table if not exists enquiries (
  id uuid primary key default gen_random_uuid(), listing_id uuid references listings(id),
  message text not null, reply_to_relay text not null, status text not null default 'queued',
  created_at timestamptz not null default now());
create table if not exists reconfirm_tokens (
  id uuid primary key default gen_random_uuid(), listing_id uuid references listings(id),
  token_hash text not null, expires_at timestamptz not null, used_at timestamptz);
alter table wanted_posts add column if not exists suburbs text[] not null default '{}';
alter table wanted_posts add column if not exists types text[] not null default '{}';
alter table wanted_posts add column if not exists status text not null default 'published';
alter table reports add column if not exists status text not null default 'open';
create index if not exists listings_search_idx on listings (status, campus_slug, suburb, type);
create index if not exists listings_expiry_idx on listings (status, expires_at);
-- RLS on every table. Public reads: published, non-illustrative, rights-cleared
-- listings and published wanted posts only. Everything else is service-role /
-- owner scoped. Policies must be covered by RLS tests before hosted launch.
do $$
declare t text;
begin
  foreach t in array array['campuses','users','sources','raw_observations','listings','photos',
    'shortlists','saved_searches','alert_consents','wanted_posts','reports','moderation_actions',
    'audit_log','partners','partner_feeds','feed_runs','commute_cache','poster_contacts',
    'enquiries','reconfirm_tokens']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;
drop policy if exists listings_public_read on listings;
create policy listings_public_read on listings for select
  using (status = 'published' and illustrative = false and rights_status <> 'private_capture'
         and (expires_at is null or expires_at > now()));
drop policy if exists wanted_public_read on wanted_posts;
create policy wanted_public_read on wanted_posts for select
  using (status = 'published' and (expires_at is null or expires_at > now()));
drop policy if exists campuses_public_read on campuses;
create policy campuses_public_read on campuses for select using (true);
-- No public policies for poster_contacts, enquiries, reconfirm_tokens, audit_log,
-- moderation_actions or raw_observations: service role only, server-side.
