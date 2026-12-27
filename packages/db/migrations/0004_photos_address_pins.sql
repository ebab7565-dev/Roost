-- Roost photo importer + address pins. No hosted database is provisioned
-- by this repo; apply only to an Eb-approved Postgres (Sydney) with backups,
-- after RLS policy tests.
-- Photos: rights-cleared supply only (direct upload, consented relay,
-- partner licence, manual rights record, explicit public licence).
-- Source-listing photos are never scraped/copied/hotlinked.
alter table photos add column if not exists alt_text text;
alter table photos add column if not exists licence_ref text;
alter table photos add column if not exists attested boolean not null default false;
alter table photos add column if not exists sort_order int not null default 0;
alter table photos add column if not exists is_cover boolean not null default false;
alter table photos add column if not exists credit text;
do $$ begin
  alter table photos add constraint photos_rights_basis_check
    check (rights_basis in ('direct_poster_upload','consented_relay_attestation',
      'partner_feed_licence','manual_admin_rights_record',
      'explicit_public_licence','licensed_stock_illustrative'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table photos add constraint photos_moderation_check
    check (moderation_status in ('pending','approved','rejected'));
exception when duplicate_object then null; end $$;
create unique index if not exists photos_listing_hash_idx
  on photos (listing_id, photo_hash) where photo_hash is not null;
create unique index if not exists photos_one_cover_idx
  on photos (listing_id) where is_cover;

-- Address pins: exact only with publicly listed exact address + coords +
-- geocode source; suburb precision must not carry coordinates.
alter table listings add column if not exists listed_address text;
alter table listings add column if not exists address_precision text not null default 'suburb';
alter table listings add column if not exists latitude double precision;
alter table listings add column if not exists longitude double precision;
alter table listings add column if not exists geocode_source text;
do $$ begin
  alter table listings add constraint listings_address_precision_check
    check (address_precision in ('exact','street','suburb'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table listings add constraint listings_exact_pin_check
    check (address_precision <> 'exact' or
      (listed_address ~ '^\d' and latitude is not null
       and longitude is not null and geocode_source is not null));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table listings add constraint listings_suburb_no_coords_check
    check (address_precision <> 'suburb' or (latitude is null and longitude is null));
exception when duplicate_object then null; end $$;

do $$
declare t text;
begin
  foreach t in array array['campuses','users','sources','raw_observations','listings','photos',
    'shortlists','saved_searches','alert_consents','wanted_posts','reports','moderation_actions',
    'audit_log','partners','partner_feeds','feed_runs','commute_cache','poster_contacts',
    'enquiries','reconfirm_tokens']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;
drop policy if exists photos_public_read on photos;
create policy photos_public_read on photos for select
  using (moderation_status = 'approved');
