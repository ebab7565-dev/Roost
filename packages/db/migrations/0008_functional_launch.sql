-- Demo-to-functional launch layer. Apply only to Eb-approved hosted Postgres.
-- Nothing here switches on accounts, email, storage or payments by itself.
alter table alert_subscriptions add column if not exists email text;
alter table alert_subscriptions add column if not exists unsubscribe_token_hash text;
alter table alert_subscriptions add column if not exists last_matched_listing_ids text[] not null default '{}';
create table if not exists email_outbox (
  id uuid primary key, kind text not null
    check (kind in ('alert','enquiry_relay','reconfirm_reminder','wanted_reply')),
  to_email text not null, subject text not null, body text not null,
  status text not null default 'queued'
    check (status in ('queued','sent','failed','suppressed')),
  attempts int not null default 0, dedupe_key text not null unique,
  last_error text, created_at timestamptz not null default now(), sent_at timestamptz
);
create index if not exists email_outbox_status_idx on email_outbox (status, created_at);
create table if not exists relay_threads (
  id uuid primary key, listing_id uuid references listings(id),
  wanted_id uuid references wanted_posts(id),
  participant_a text not null, participant_b text not null,
  status text not null default 'open' check (status in ('open','closed','blocked')),
  created_at timestamptz not null default now()
);
create table if not exists relay_messages (
  id uuid primary key, thread_id uuid not null references relay_threads(id),
  sender text not null, body text not null,
  status text not null default 'pending_moderation'
    check (status in ('pending_moderation','delivered','rejected')),
  contact_details_scrubbed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists relay_messages_thread_idx on relay_messages (thread_id, created_at);
create table if not exists payment_events (
  id uuid primary key, provider_event_id text not null unique, type text not null,
  promotion_id uuid references promotions(id), amount_cents int, currency text,
  processed_at timestamptz not null default now()
);
create table if not exists analytics_events (
  id uuid primary key, name text not null, properties jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists analytics_events_name_idx on analytics_events (name, created_at);
alter table email_outbox enable row level security;
alter table relay_threads enable row level security;
alter table relay_messages enable row level security;
alter table payment_events enable row level security;
alter table analytics_events enable row level security;
-- Owner/service policies are added at hosted provisioning with real auth
-- roles; until then RLS default-denies anon/authenticated direct access and
-- only the server service role (which bypasses RLS) operates these tables.
create or replace function roost_expire_stale()
returns int language plpgsql as $$
declare n int;
begin
  update listings set status = 'expired'
   where status = 'published' and expires_at is not null and expires_at < now();
  get diagnostics n = row_count;
  update wanted_posts set status = 'expired'
   where status in ('published','pending_moderation')
     and expires_at is not null and expires_at < now();
  update promotions set status = 'expired'
   where status = 'active' and ends_at is not null and ends_at < now();
  return n;
end $$;
