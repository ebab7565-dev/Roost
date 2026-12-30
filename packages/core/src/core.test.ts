import { describe, expect, it } from "vitest";
import { assertCanPublish, canPublish, freshnessScore, isEffectivelyExpired, isExpired, sourceCrawlAgeDays, rankingScore, riskFlags, trueWeeklyCost, validateListing } from "./index";
const base = { title:"Room in Clayton", suburb:"Clayton", type:"room" as const, rentPerWeek:250, billsIncluded:false, estimatedBillsPerWeek:30, availableFrom:"2027-02-01", leaseWeeks:26, rightToListDeclared:true, consentStatus:"granted" as const, rightsStatus:"rights_holder_supplied" as const, lastConfirmedAt:"2026-12-27T00:00:00Z" };
describe("core", () => {
  it("true cost adds estimated bills only when not included", () => {
    expect(trueWeeklyCost(base)).toBe(280);
    expect(trueWeeklyCost({...base,billsIncluded:true})).toBe(250);
  });
  it("ranking charges $2 per PT minute", () => expect(rankingScore(280, 20)).toBe(320));
  it("freshness decays; rooms expire at 7 days, others at 14", () => {
    const now = new Date("2026-12-27T00:00:00Z");
    expect(freshnessScore("2026-12-27T00:00:00Z", now)).toBe(100);
    expect(isExpired("2026-12-19T00:00:00Z", "room", now)).toBe(true);
    expect(isExpired("2026-12-19T00:00:00Z", "lease_transfer", now)).toBe(false);
    expect(isExpired("2026-12-12T00:00:00Z", "lease_transfer", now)).toBe(true);
  });
  it("private capture can never publish", () => {
    expect(canPublish("private_capture")).toBe(false);
    expect(() => assertCanPublish("private_capture")).toThrow();
    expect(canPublish("partner_licensed")).toBe(true);
  });
  it("risk flags and validation", () => {
    expect(riskFlags({rentPerWeek:100, suburbMedianRent:300, consentStatus:"unsure"})).toContain("price_far_below_benchmark");
    expect(validateListing(base)).toEqual([]);
    expect(validateListing({...base,title:""})).toContain("title_too_short");
    expect(validateListing({...base,rightToListDeclared:false})).toContain("right_to_list_declaration_required");
    expect(validateListing({...base,description:"email me at a@b.com"})).toContain("contact_details_not_allowed_use_relay");
  });
});

import { canDisplayPhoto, normalisePhotoImport, orderedPhotos,
  validateAddressPin, validatePhoto, type ListingPhoto } from "./index";
describe("photo importer rights", () => {
  const photo = (over: Partial<ListingPhoto> = {}): ListingPhoto => ({
    storageKey: "pending-upload/abc/room.jpg", alt: "Sunny bedroom with desk",
    rightsBasis: "direct_poster_upload", attested: true,
    moderationStatus: "pending", sortOrder: 0, ...over });
  it("does not block photo hosts when the rights record is valid", () => {
    expect(validatePhoto(photo({ storageKey: "https://flatmates.com.au/photo/1.jpg" }))).toEqual([]);
    expect(validatePhoto(photo({ storageKey: "https://scontent.fbcdn.net/x.jpg",
      rightsBasis: "partner_feed_licence", licenceRef: "feed-1" }))).toEqual([]);
  });
  it("requires attestation or licence reference by basis", () => {
    expect(validatePhoto(photo({ attested: false }))).toContain("photo_rights_attestation_required");
    expect(validatePhoto(photo({ rightsBasis: "partner_feed_licence" })))
      .toContain("photo_licence_reference_required");
    expect(validatePhoto(photo({ rightsBasis: "explicit_public_licence",
      licenceRef: "CC BY 4.0 https://example.org/licence" }))).toEqual([]);
  });
  it("only approved photos display, cover first", () => {
    const rights = { rightsApprover: "Poster", rightsScope: "this listing",
      rightsGrantedAt: "2026-12-28T00:00:00Z", suppliedByRightsHolder: true };
    const a = photo({ ...rights, storageKey: "a.jpg", moderationStatus: "approved", sortOrder: 1 });
    const b = photo({ ...rights, storageKey: "b.jpg", moderationStatus: "approved", sortOrder: 0, isCover: false });
    const c = photo({ ...rights, storageKey: "c.jpg", moderationStatus: "pending", sortOrder: 0 });
    const ctx = { featureEnabled: true, listingEnabled: true, operatorEnabled: true };
    expect(canDisplayPhoto(c, ctx)).toBe(false);
    expect(canDisplayPhoto(a)).toBe(false); // flag off by default
    expect(orderedPhotos([a, b, c], ctx).map(p => p.storageKey)).toEqual(["b.jpg", "a.jpg"]);
    expect(orderedPhotos([{ ...a, isCover: true }, b], ctx).map(p => p.storageKey)).toEqual(["a.jpg", "b.jpg"]);
  });
  it("import normalisation dedupes by hash and marks cover", () => {
    const h = "a".repeat(64);
    const r = normalisePhotoImport([photo({ photoHash: h }), photo({ photoHash: h, storageKey: "x.jpg" })]);
    expect(r.photos).toHaveLength(1); expect(r.duplicates).toHaveLength(1);
    expect(r.photos[0]?.isCover).toBe(true);
  });
});
describe("address pins", () => {
  it("exact pin requires listed address, coords and geocode source", () => {
    expect(validateAddressPin({ addressPrecision: "exact", latitude: -37.9, longitude: 145.1 }))
      .toContain("exact_pin_requires_listed_street_address");
    expect(validateAddressPin({ addressPrecision: "exact",
      listedAddress: "12 Arnott Street, Clayton", latitude: -37.9, longitude: 145.1,
      geocodeSource: "g-naf" })).toEqual([]);
  });
  it("suburb precision must not carry coordinates", () => {
    expect(validateAddressPin({ addressPrecision: "suburb", latitude: -37.9, longitude: 145.1 }))
      .toContain("suburb_precision_must_not_carry_coordinates");
    expect(validateAddressPin({})).toEqual([]);
  });
});

describe("source crawl age formats", () => {
  it("parses every recorded notes format", () => {
    expect(sourceCrawlAgeDays({ observationNotes: "Crawl 18 days old" })).toBe(18);
    expect(sourceCrawlAgeDays({ observationNotes: "Crawl ~316 days; stale, very low rent verify." })).toBe(316);
    expect(sourceCrawlAgeDays({ observationNotes: "From Domain search results crawled about 26 days ago" })).toBe(26);
    expect(sourceCrawlAgeDays({ observationNotes: "Page crawl was 9 days old at check" })).toBe(9);
    expect(sourceCrawlAgeDays({ observationNotes: "Crawl 18d; stale." })).toBe(18);
    expect(sourceCrawlAgeDays({ observationNotes: "search-index crawl 12-14 days prior" })).toBe(12);
    expect(sourceCrawlAgeDays({ observationNotes: "Weekly rent as listed" })).toBe(0);
  });
  it("expires stale-crawl rooms under the 7-day rule", () => {
    const now = new Date("2026-12-30T00:00:00Z");
    expect(isEffectivelyExpired({ type: "room", lastConfirmedAt: "2026-12-28T00:00:00Z",
      observationNotes: "Crawl ~316 days; stale." }, now)).toBe(true);
  });
});
