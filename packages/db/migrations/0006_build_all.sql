-- Build-all readiness: alerts, shortlist sharing, source permissions,
-- price-observation history (checked dates only), checklist progress.
-- Apply only to an Eb-approved hosted Postgres. Nothing here switches on
-- accounts, email, storage or payments by itself.
create table if not exists alert_subscriptions (
  id uuid primary key, user_id uuid references users(id),
  criteria jsonb not null, consented_at timestamptz not null,
  unsubscribed_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists shortlist_shares (
  id uuid primary key, owner_id uuid references users(id),
  listing_ids text[] not null, created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create table if not exists source_permissions (
  id uuid primary key, source_name text not null unique,
  status text not null default 'research_only'
    check (status in ('research_only','permission_requested','partner_feed',
      'consented_relay','direct_post','declined','takedown')),
  basis text, granted_at timestamptz, expires_at timestamptz,
  updated_at timestamptz not null default now()
);
-- One row per checked observation. History is only ever what was checked;
-- suburb change needs comparable checked dates, never backfilled history.
create table if not exists price_observations (
  id uuid primary key, city text not null, suburb text not null,
  rent_per_week numeric not null, type text, source_name text,
  source_url text, checked_at timestamptz not null,
  address_precision text check (address_precision in ('exact','street','suburb'))
);
create index if not exists price_observations_city_suburb_checked
  on price_observations (city, suburb, checked_at);
create table if not exists checklist_progress (
  id uuid primary key, user_id uuid references users(id),
  checklist text not null, item_key text not null, done boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, checklist, item_key)
);
alter table alert_subscriptions enable row level security;
alter table shortlist_shares enable row level security;
alter table source_permissions enable row level security;
alter table price_observations enable row level security;
alter table checklist_progress enable row level security;
