# Permission-gated photo import (built, OFF)

No listing photos are fetched, copied or hotlinked. A photo can display
only when ALL of these hold (`canDisplayPhoto` in packages/core):

1. `ROOST_PHOTO_IMPORT_ENABLED=1` (off by default; forced off in
   staging/public-demo), AND
2. per-listing `photoImportEnabled` and per-operator
   `operatorPhotoImportEnabled` are true, AND
3. complete rights record: basis, approver, scope, grant date, optional
   expiry, `suppliedByRightsHolder: true` (file/URL supplied by the
   rights holder only), licence reference where the basis needs one, AND
4. moderation `pending -> approved` via `transitionPhoto`, which emits
   an audit event for `photo_audit_events`, AND
5. not revoked and rights not expired. Revoke/takedown
   (`transitionPhoto(photo, "revoked", actor, { reason })`) blocks
   display immediately; reinstate returns to pending, never live.

Hash (SHA-256) dedupe, alt text, max 20, unique cover: existing
`validatePhotos` / `normalisePhotoImport`. Schema:
`packages/db/migrations/0007_photo_permission_gate.sql`.

Bulk: `bulkImportApprovedPhotos(batch)` imports a rights-holder-supplied
batch/feed/list in one go, only for `approvedListingIds` in the documented
scope; out-of-scope and duplicate-hash items are rejected with reasons,
imports land pending with audit events. It never fetches source photos.

## Enable after documented approval (exact steps)
1. Save the rights holder's written YES (approver name/role, scope,
   expiry) in the consent record; keep the email/message.
2. Operator supplies the photo files or URLs themselves. Upload to
   storage; record storage key, SHA-256, alt text, credit.
3. Create photo rows `moderationStatus: "pending"` with the full rights
   record; persist the `imported_pending` audit event.
4. Moderator approves via `transitionPhoto(..., "approved", actor)`;
   persist the audit event. Approval fails without a complete record.
5. Set that operator's and those listings' enable flags true.
6. Set `ROOST_PHOTO_IMPORT_ENABLED=1` in hosting env (not demo) and
   redeploy. Photos go live instantly; no code change needed.
7. Takedown: revoke with reason (instant), then delete storage object.
