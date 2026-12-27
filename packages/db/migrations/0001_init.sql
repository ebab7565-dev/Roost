-- Nestegg Phase 0 schema. No live database is provisioned by this repo.
create extension if not exists pgcrypto;
create type rights_status as enum ('private_capture','rights_holder_supplied','partner_licensed');
create type listing_status as enum ('draft','pending_moderation','published','filled','expired','removed');
create table campuses (id uuid primary key default gen_random_uuid(), slug text unique not null, university text not null, name text not null, suburb text not null, lat double precision, lng double precision);
create table users (id uuid primary key default gen_random_uuid(), email text unique not null, role text not null default 'student', created_at timestamptz not null default now());
create table sources (id uuid primary key default gen_random_uuid(), kind text not null, licence_basis text, created_at timestamptz not null default now());
create table raw_observations (id uuid primary key default gen_random_uuid(), source_id uuid references sources(id), rights_status rights_status not null, payload jsonb not null, parser_version text, created_at timestamptz not null default now());
create table listings (
  id uuid primary key default gen_random_uuid(), campus_slug text references campuses(slug),
  title text not null, suburb text not null, type text not null,
  rent_per_week numeric not null check (rent_per_week > 0), bills_included boolean not null default false,
  estimated_bills_per_week numeric, bond numeric, available_from date, lease_weeks int,
  bedrooms int, bathrooms int, housemates int, household_count int, age_range text, gender_split text,
  furnished boolean, ensuite boolean, consent_status text not null default 'unsure',
  rights_status rights_status not null, status listing_status not null default 'pending_moderation',
  source_url text, last_confirmed_at timestamptz not null default now(),
  check (status <> 'published' or rights_status <> 'private_capture')
);
create table photos (id uuid primary key default gen_random_uuid(), listing_id uuid references listings(id), storage_key text not null, rights_basis text not null, photo_hash text, moderation_status text not null default 'pending');
create table shortlists (user_id uuid references users(id), listing_id uuid references listings(id), primary key(user_id, listing_id));
create table saved_searches (id uuid primary key default gen_random_uuid(), user_id uuid references users(id), campus_slug text, criteria jsonb not null);
create table alert_consents (id uuid primary key default gen_random_uuid(), user_id uuid references users(id), consented_at timestamptz not null, unsubscribed_at timestamptz);
create table wanted_posts (id uuid primary key default gen_random_uuid(), user_id uuid references users(id), campus_slug text, budget_per_week numeric, move_in_by date, notes text, expires_at timestamptz);
create table reports (id uuid primary key default gen_random_uuid(), listing_id uuid references listings(id), reason text not null, created_at timestamptz not null default now());
create table moderation_actions (id uuid primary key default gen_random_uuid(), listing_id uuid references listings(id), actor_id uuid references users(id), action text not null, reason text, created_at timestamptz not null default now());
create table audit_log (id uuid primary key default gen_random_uuid(), actor_id uuid, event text not null, detail jsonb, created_at timestamptz not null default now());
create table partners (id uuid primary key default gen_random_uuid(), name text not null, licence_expires_at timestamptz);
create table partner_feeds (id uuid primary key default gen_random_uuid(), partner_id uuid references partners(id), kind text not null, credentials_ref text);
create table feed_runs (id uuid primary key default gen_random_uuid(), feed_id uuid references partner_feeds(id), status text not null, detail jsonb, created_at timestamptz not null default now());
create table commute_cache (listing_id uuid references listings(id), campus_slug text, minutes int, mode text, nearest_stop text, gtfs_version text, computed_at timestamptz not null default now(), primary key(listing_id, campus_slug));
-- RLS: enable on every table before any hosted deployment; policies are reviewed in docs/architecture.md.
-- alter table listings enable row level security; -- etc. Service key stays server-only.
