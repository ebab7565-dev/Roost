import { describe, expect, it } from "vitest";
import { accuracyLabel, COMPARE_CAP, duplicateScore, findDuplicate, rateLimitAllows, reconfirmTokenUsable,
  riskFlags, searchListings, toggleId, validateWanted, wantedMatches,
  type ListingRecord, type WantedPost } from "./index";
const now = new Date("2026-12-27T00:00:00Z");
function rec(p: Partial<ListingRecord>): ListingRecord {
  return { id:"x", title:"Sunny room near Clayton station", suburb:"Clayton", campusSlug:"monash-clayton",
    type:"room", rentPerWeek:250, billsIncluded:false, estimatedBillsPerWeek:30, availableFrom:"2027-02-01",
    leaseWeeks:26, consentStatus:"granted", rightsStatus:"rights_holder_supplied", rightToListDeclared:true,
    lastConfirmedAt:"2026-12-27T00:00:00Z", status:"published", createdAt:"2026-12-27T00:00:00Z",
    expiresAt:"2027-01-03T00:00:00Z", riskFlags:[], ptMinutes:12, ...p };
}
describe("phase1 core", () => {
  it("search filters and ranks by true cost + PT, hides pending/expired/illustrative", () => {
    const listings = [rec({id:"a"}), rec({id:"b", rentPerWeek:200, ptMinutes:40}),
      rec({id:"c", status:"pending_moderation"}), rec({id:"d", illustrative:true}),
      rec({id:"e", lastConfirmedAt:"2026-12-01T00:00:00Z"})];
    expect(searchListings(listings, {}, now).map(l=>l.id)).toEqual(["a","b"]);
    expect(searchListings(listings, {includeIllustrative:true}, now).map(l=>l.id)).toContain("d");
    expect(searchListings(listings, {maxTrueCost:240}, now).map(l=>l.id)).toEqual(["b"]);
    expect(searchListings(listings, {type:"sublet"}, now)).toEqual([]);
    expect(searchListings(listings, {availableBy:"2027-01-01"}, now)).toEqual([]);
  });
  it("duplicate detection", () => {
    expect(duplicateScore(rec({}), rec({id:"y"}))).toBeGreaterThanOrEqual(0.75);
    expect(findDuplicate(rec({}), [rec({id:"y"})])?.id).toBe("y");
    expect(findDuplicate(rec({suburb:"Brunswick", rentPerWeek:400, title:"Different place entirely"}), [rec({id:"y"})])).toBeUndefined();
  });
  it("risk flags: scam patterns, consent, bond, contact details", () => {
    const f = riskFlags({ rentPerWeek:90, consentStatus:"not_asked", type:"sublet", bond:2000,
      description:"pay bond now to secure, call 0412 345 678" });
    expect(f).toEqual(expect.arrayContaining(["price_unusually_low","consent_not_asked","bond_unusually_high","payment_before_inspection","contact_details_in_text"]));
  });
  it("wanted validation and matching", () => {
    const w: WantedPost = { id:"w", campusSlug:"monash-clayton", suburbs:["Clayton"], maxTrueCost:300,
      types:["room"], createdAt:now.toISOString(), expiresAt:"2027-01-10T00:00:00Z", status:"published" };
    expect(validateWanted(w)).toEqual([]);
    expect(validateWanted({...w, maxTrueCost:10})).toContain("budget_out_of_range");
    expect(wantedMatches(w, [rec({id:"a"}), rec({id:"b", suburb:"Oakleigh"})], now).map(l=>l.id)).toEqual(["a"]);
  });
  it("shortlist toggle and compare cap", () => {
    expect(toggleId([], "a")).toEqual(["a"]);
    expect(toggleId(["a"], "a")).toEqual([]);
    expect(toggleId(["1","2","3","4"], "5", COMPARE_CAP)).toEqual(["1","2","3","4"]);
  });
  it("rate limit and reconfirm token windows", () => {
    expect(rateLimitAllows([1000,2000], 3000, 2, 10000)).toBe(false);
    expect(rateLimitAllows([1000], 3000, 2, 10000)).toBe(true);
    expect(reconfirmTokenUsable({expiresAt:"2027-01-01T00:00:00Z"}, now)).toBe(true);
    expect(reconfirmTokenUsable({expiresAt:"2027-01-01T00:00:00Z", usedAt:now.toISOString()}, now)).toBe(false);
    expect(reconfirmTokenUsable({expiresAt:"2026-12-01T00:00:00Z"}, now)).toBe(false);
  });
});
describe("staging real-source observations", () => {
  const obs = (over: Partial<ListingRecord> = {}): ListingRecord => ({
    id: "obs-1", title: "Room in Clayton share house", suburb: "Clayton", campusSlug: "monash-clayton",
    type: "room", rentPerWeek: 280, billsIncluded: true, availableFrom: "2027-02-01", leaseWeeks: 26,
    consentStatus: "not_asked", rightsStatus: "private_capture", rightToListDeclared: false,
    sourceUrl: "https://flatmates.com.au/example", sourceName: "Flatmates",
    sourceCheckedAt: "2026-12-27T00:00:00Z", confidence: "high", observationKind: "public_source",
    status: "published", createdAt: "2026-12-27T00:00:00Z", lastConfirmedAt: "2026-12-27T00:00:00Z",
    expiresAt: "2027-01-03T00:00:00Z", riskFlags: [], illustrative: false, ptMinutes: 12, ...over,
  });
  const now = new Date("2026-12-27T12:00:00Z");
  it("hidden without staging flag, visible with it, expired hidden", () => {
    expect(searchListings([obs()], {}, now)).toEqual([]);
    expect(searchListings([obs()], { includeStagingObservations: true }, now)).toHaveLength(1);
    expect(searchListings([obs()], { includeStagingObservations: true }, new Date("2027-01-10T00:00:00Z"))).toEqual([]);
  });
  it("accuracy label names source, checked date, confidence, staleness", () => {
    expect(accuracyLabel(obs(), now)).toContain("Flatmates · checked today · high confidence");
    expect(accuracyLabel(obs(), new Date("2027-01-05T00:00:00Z"))).toContain("stale");
  });
});
