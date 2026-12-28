-- Full functionality readiness: profiles, Room Wanted replies, monetisation.
-- Apply only to an Eb-approved hosted Postgres. RLS must be enabled with
-- owner-only policies before real users; service role bypasses RLS.
create table if not exists profiles (
  id uuid primary key, display_name text, city text, occupation text,
  age_range text, lifestyle text, pets text, smoking text, cleanliness text,
  social_level text, visibility text not null default 'public'
    check (visibility in ('public','matched_only')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table wanted_posts add column if not exists profile_id uuid references profiles(id);
alter table wanted_posts add column if not exists display_name text;
alter table wanted_posts add column if not exists city text;
alter table wanted_posts add column if not exists visibility text not null default 'public';
create table if not exists wanted_replies (
  id uuid primary key, wanted_id uuid not null, sender_profile_id uuid references profiles(id),
  sender_name text not null, message text not null,
  status text not null default 'pending_moderation'
    check (status in ('pending_moderation','delivered','rejected')),
  contact_details_scrubbed boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists promotions (
  id uuid primary key, listing_id uuid not null, weeks int not null check (weeks between 1 and 12),
  total_cents int not null, status text not null default 'draft'
    check (status in ('draft','pending_payment','active','paused','refunded','expired')),
  payment_ref text, starts_at timestamptz, ends_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists ad_bids (
  id uuid primary key, listing_id uuid not null, advertiser_id uuid not null,
  max_bid_cents int not null check (max_bid_cents between 100 and 20000),
  daily_cap_cents int not null, total_cap_cents int not null,
  spent_cents int not null default 0,
  status text not null default 'draft' check (status in ('draft','active','paused','exhausted','rejected')),
  city text, types text[], created_at timestamptz not null default now(),
  check (daily_cap_cents >= max_bid_cents), check (total_cap_cents >= max_bid_cents)
);
create table if not exists ad_impressions (
  id uuid primary key, bid_id uuid references ad_bids(id), listing_id uuid not null,
  slot int not null check (slot % 8 = 0), clearing_price_cents int not null,
  created_at timestamptz not null default now()
);
alter table profiles enable row level security;
alter table wanted_replies enable row level security;
alter table promotions enable row level security;
alter table ad_bids enable row level security;
alter table ad_impressions enable row level security;
