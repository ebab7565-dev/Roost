-- Permission-gated photo import. Feature flag ROOST_PHOTO_IMPORT_ENABLED
-- stays OFF until documented rights-holder approval. No photos are
-- fetched/copied/hotlinked by this migration or the importer.
alter table photos add column if not exists rights_approver text;
alter table photos add column if not exists rights_scope text;
alter table photos add column if not exists rights_granted_at timestamptz;
alter table photos add column if not exists rights_expires_at timestamptz;
alter table photos add column if not exists supplied_by_rights_holder boolean not null default false;
alter table photos add column if not exists operator_id text;
alter table photos add column if not exists revoked_at timestamptz;
alter table photos add column if not exists revoke_reason text;
alter table listings add column if not exists photo_import_enabled boolean not null default false;
alter table listings add column if not exists operator_photo_import_enabled boolean not null default false;
create table if not exists photo_audit_events (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid, listing_id uuid, operator_id text,
  action text not null check (action in ('imported_pending','approved','rejected','revoked','reinstated')),
  actor text not null, reason text,
  rights_basis text, rights_approver text, rights_scope text,
  created_at timestamptz not null default now()
);
alter table photo_audit_events enable row level security;
-- Public read only for approved, unrevoked, unexpired photos with a
-- complete rights record. App feature flag + per-operator/per-listing
-- enables are enforced in core canDisplayPhoto on top of this.
drop policy if exists photos_public_read on photos;
create policy photos_public_read on photos for select
  using (moderation_status = 'approved' and revoked_at is null
    and (rights_expires_at is null or rights_expires_at > now())
    and (rights_basis = 'licensed_stock_illustrative'
      or (rights_approver is not null and rights_scope is not null
        and rights_granted_at is not null and supplied_by_rights_holder)));
