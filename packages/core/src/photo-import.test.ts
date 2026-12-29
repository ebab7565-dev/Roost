import { describe, expect, it } from "vitest";
import { canDisplayPhoto, transitionPhoto, type ListingPhoto } from "./index";

const base: ListingPhoto = {
  id: "p1", storageKey: "operator-supplied/thinkcozy/room1.jpg",
  alt: "Bedroom supplied by operator", rightsBasis: "partner_feed_licence",
  licenceRef: "consent-email-2026-12-28", rightsApprover: "ThinkCozy manager",
  rightsScope: "7 Melbourne rooms, Roost listing pages",
  rightsGrantedAt: "2026-12-28T00:00:00Z", suppliedByRightsHolder: true,
  operatorId: "thinkcozy", moderationStatus: "pending", sortOrder: 0,
};
const ctx = { featureEnabled: true, listingEnabled: true, operatorEnabled: true,
  now: "2026-12-29T00:00:00Z" };

describe("permission-gated photo import", () => {
  it("flag off / listing off / operator off all block display", () => {
    const approved = { ...base, moderationStatus: "approved" as const };
    expect(canDisplayPhoto(approved)).toBe(false);
    expect(canDisplayPhoto(approved, { ...ctx, featureEnabled: false })).toBe(false);
    expect(canDisplayPhoto(approved, { ...ctx, listingEnabled: false })).toBe(false);
    expect(canDisplayPhoto(approved, { ...ctx, operatorEnabled: false })).toBe(false);
    expect(canDisplayPhoto(approved, ctx)).toBe(true);
  });
  it("incomplete rights record or non-supplied file never displays", () => {
    const approved = { ...base, moderationStatus: "approved" as const };
    expect(canDisplayPhoto({ ...approved, rightsApprover: undefined }, ctx)).toBe(false);
    expect(canDisplayPhoto({ ...approved, suppliedByRightsHolder: false }, ctx)).toBe(false);
    expect(canDisplayPhoto({ ...approved, rightsScope: undefined }, ctx)).toBe(false);
  });
  it("expiry and revoke block display immediately", () => {
    const approved = { ...base, moderationStatus: "approved" as const };
    expect(canDisplayPhoto({ ...approved, rightsExpiresAt: "2026-12-28T12:00:00Z" }, ctx)).toBe(false);
    const r = transitionPhoto(approved, "revoked", "admin", { reason: "takedown request" });
    expect(r.errors).toEqual([]);
    expect(canDisplayPhoto(r.photo, ctx)).toBe(false);
    expect(r.event.action).toBe("revoked");
  });
  it("pending -> approved only with complete record, audit event emitted", () => {
    const ok = transitionPhoto(base, "approved", "moderator", { listingId: "l1" });
    expect(ok.errors).toEqual([]);
    expect(ok.photo.moderationStatus).toBe("approved");
    expect(ok.event).toMatchObject({ action: "approved", actor: "moderator",
      rightsApprover: "ThinkCozy manager" });
    const bad = transitionPhoto({ ...base, rightsApprover: undefined }, "approved", "moderator");
    expect(bad.errors).toContain("photo_rights_record_incomplete");
    expect(bad.photo.moderationStatus).toBe("pending");
  });
  it("reinstate returns to pending, never straight to display", () => {
    const revoked = transitionPhoto({ ...base, moderationStatus: "approved" },
      "revoked", "admin", { reason: "dispute" }).photo;
    const back = transitionPhoto(revoked, "reinstated", "admin");
    expect(back.photo.moderationStatus).toBe("pending");
    expect(canDisplayPhoto(back.photo, ctx)).toBe(false);
  });
});

import { bulkImportApprovedPhotos } from "./index";
describe("bulk import inside approval scope only", () => {
  const batch = {
    operatorId: "thinkcozy", rightsBasis: "partner_feed_licence" as const,
    rightsApprover: "ThinkCozy manager", rightsScope: "listings l1,l2",
    rightsGrantedAt: "2026-12-28T00:00:00Z", licenceRef: "consent-1",
    approvedListingIds: ["l1", "l2"], suppliedByRightsHolder: true as const,
    items: [
      { listingId: "l1", storageKey: "supplied/a.jpg", alt: "Room A supplied",
        photoHash: "a".repeat(64) },
      { listingId: "l1", storageKey: "supplied/a2.jpg", alt: "Room A duplicate",
        photoHash: "a".repeat(64) },
      { listingId: "l9", storageKey: "supplied/x.jpg", alt: "Outside scope room" },
      { listingId: "l2", storageKey: "supplied/b.jpg", alt: "Room B supplied" },
    ] };
  it("imports in-scope pending, rejects duplicates and out-of-scope", () => {
    const r = bulkImportApprovedPhotos(batch);
    expect(r.imported.map(i => i.listingId)).toEqual(["l1", "l2"]);
    expect(r.imported.every(i => i.photo.moderationStatus === "pending")).toBe(true);
    expect(r.rejected).toHaveLength(2);
    expect(r.rejected[1]?.errors).toContain("photo_listing_outside_approved_scope");
    expect(r.events).toHaveLength(2);
    expect(r.events[0]?.action).toBe("imported_pending");
  });
  it("empty scope imports nothing", () => {
    const r = bulkImportApprovedPhotos({ ...batch, approvedListingIds: [] });
    expect(r.imported).toEqual([]);
  });
});
