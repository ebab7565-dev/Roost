/** Five-city expansion (2026-12-28): counts per city/anchor, trust and
 *  freshness labels, dealbreakers, enquiry pack, API city gate. The debate
 *  verdict was freshness/trust first — these tests pin the honest labels. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ANCHOR_SLUGS, arrangementLabel, enquiryPack, freshnessState, isNewSinceVisit,
  matchesDealbreakers, priceOutlierCaution, searchListings, trustTier,
  type ListingRecord,
} from "@roost/core";
import { GET as getListings, POST as postListing } from "../app/api/listings/route";
import { ANCHORS, CITIES, anchorsForCity } from "../app/anchors";
import { observationCatalogue, stagingObservations, stagingObservationsForCampus } from "../app/data";
import { MemoryRepository, setRepository } from "./store";

const CITY_COUNTS: Record<string, number> = {
  Melbourne: 308, Sydney: 317, Brisbane: 338, Perth: 313, Adelaide: 309,
};
const ANCHOR_COUNTS: Record<string, number> = {
  "usyd-camperdown": 111, "uts-city": 134, "unsw-kensington": 77,
  "macquarie-university": 52, "sydney-cbd": 102, "rpa-hospital": 54,
  "prince-of-wales-hospital": 71, "uq-st-lucia": 116, "qut-gardens-point": 91,
  "griffith-nathan": 69, "brisbane-cbd": 204, "royal-brisbane-hospital": 79,
  "pa-hospital": 114, "uwa-crawley": 28, "curtin-bentley": 128, "ecu-joondalup": 38,
  "murdoch-university": 43, "perth-cbd": 157, "royal-perth-hospital": 111,
  "fiona-stanley-hospital": 43, "adelaide-university-city": 218,
  "flinders-bedford-park": 59, "adelaide-cbd": 282, "royal-adelaide-hospital": 150,
  "flinders-medical-centre": 58,
};
beforeEach(() => { setRepository(new MemoryRepository()); delete process.env.NESTEGG_PRODUCTION_MODE; });
afterEach(() => { delete process.env.NESTEGG_STAGING; delete process.env.NESTEGG_PUBLIC_DEMO;
  delete process.env.NESTEGG_PRODUCTION_MODE; });

describe("five-city catalogue", () => {
  it("counts per city and per new anchor; every anchor has listings", () => {
    for (const [city, n] of Object.entries(CITY_COUNTS))
      expect(observationCatalogue.filter(o => (o.city ?? "Melbourne") === city), city).toHaveLength(n);
    for (const [slug, n] of Object.entries(ANCHOR_COUNTS))
      expect(stagingObservationsForCampus(slug), slug).toHaveLength(n);
    for (const slug of ANCHOR_SLUGS)
      expect(stagingObservationsForCampus(slug).length, slug).toBeGreaterThan(0);
  });
  it("city selector model: five cities, anchors grouped, kinds present", () => {
    expect(CITIES.map(c => c.name)).toEqual(["Melbourne", "Sydney", "Brisbane", "Perth", "Adelaide"]);
    for (const city of CITIES) {
      const anchors = anchorsForCity(city.slug);
      expect(anchors.length, city.slug).toBeGreaterThanOrEqual(5);
      expect(anchors.some(a => a.kind === "campus")).toBe(true);
      expect(anchors.some(a => a.kind === "cbd" || a.kind === "work")).toBe(true);
      expect(anchors.some(a => a.kind === "hospital")).toBe(true);
      expect(anchors.map(a => a.slug)).toContain(city.defaultAnchor);
    }
    expect(ANCHORS).toHaveLength(36);
  });
  it("new-city listings: checked 2026-12-28, https source, sane PT, no contact details", () => {
    const fresh = stagingObservations.filter(l => l.city && l.city !== "Melbourne");
    expect(fresh.length).toBe(2589);
    for (const l of fresh) {
      expect(l.sourceCheckedAt).toBe("2026-12-28T00:00:00Z");
      expect(l.sourceUrl).toMatch(/^https:\/\//);
      expect(l.ptMinutes).toBeGreaterThan(0);
      expect(l.ptMinutes).toBeLessThan(180);
      expect(l.distanceKm).toBeLessThan(60);
      const text = `${l.title} ${l.description ?? ""} ${l.observationNotes ?? ""}`;
      expect(text).not.toMatch(/04\d{2}[\s-]?\d{3}[\s-]?\d{3}/);
      expect(text).not.toMatch(/[\w.]+@[\w.]+\.\w+/);
      if (l.addressPrecision === "exact") expect(l.listedAddress).toMatch(/^\d/);
    }
  });
  it("Sydney Kensington gets Sydney PT, not Melbourne's", () => {
    const syd = stagingObservationsForCampus("unsw-kensington")
      .find(l => l.suburb === "Kensington")!;
    expect(syd.city).toBe("Sydney");
    expect(syd.distanceKm).toBeLessThan(3);
  });
});

const base = (over: Partial<ListingRecord>): ListingRecord => ({
  id: "x", title: "Room", suburb: "Newtown", city: "Sydney", type: "room",
  rentPerWeek: 300, billsIncluded: true, status: "published",
  consentStatus: "pending", rightsStatus: "private_capture",
  observationKind: "public_source", illustrative: false,
  sourceCheckedAt: "2026-12-28T00:00:00Z", lastConfirmedAt: "2026-12-28T00:00:00Z",
  createdAt: "2026-12-28T00:00:00Z", expiresAt: "2027-01-04T00:00:00Z",
  riskFlags: [], ...over,
} as ListingRecord);

describe("trust, freshness, dealbreakers", () => {
  it("research listings are source-checked, never poster-confirmed", () => {
    expect(trustTier(base({})).tier).toBe("source_checked");
    expect(trustTier(base({ observationKind: undefined, consentStatus: "granted",
      rightsStatus: "rights_holder_supplied" })).tier).toBe("poster_confirmed");
    expect(trustTier(base({ illustrative: true })).tier).toBe("illustrative");
  });
  it("freshness shows checked and recheck-by dates", () => {
    const f = freshnessState(base({}), new Date("2026-12-28T12:00:00Z"));
    expect(f.checkedDate).toBe("2026-12-28");
    expect(f.expiresDate).toBe("2027-01-04"); // rooms: 7 days
    expect(f.state).toBe("fresh");
    expect(f.label).toContain("recheck by 2027-01-04");
    expect(freshnessState(base({}), new Date("2027-01-20T00:00:00Z")).state).toBe("expired");
  });
  it("dealbreakers: unknown never passes", () => {
    expect(matchesDealbreakers(base({ furnished: undefined }), { furnishedOnly: true })).toBe(false);
    expect(matchesDealbreakers(base({ furnished: true }), { furnishedOnly: true })).toBe(true);
    expect(matchesDealbreakers(base({ ensuite: undefined }), { ensuiteOnly: true })).toBe(false);
    expect(matchesDealbreakers(base({ billsUnknown: true }), { billsIncludedOnly: true })).toBe(false);
    expect(matchesDealbreakers(base({ availableFrom: undefined }),
      { availableBy: "2027-01-15" })).toBe(false);
    expect(searchListings([base({ furnished: undefined }), base({ id: "y", furnished: true })],
      { furnishedOnly: true, includeStagingObservations: true },
      new Date("2026-12-28T12:00:00Z"))).toHaveLength(1);
  });
  it("arrangement/bond label is plain and honest about unknowns", () => {
    expect(arrangementLabel(base({ bond: 1200 }))).toContain("bond $1,200 (about 4.0 weeks' rent)");
    expect(arrangementLabel(base({}))).toContain("bond not stated");
  });
  it("price outlier caution needs a sample and names it", () => {
    const sample = Array.from({ length: 6 }, (_, i) => ({
      type: "room" as const, campusSlug: "usyd-camperdown", illustrative: false,
      rentPerWeek: 400 + i * 10, billsIncluded: true,
    }));
    const cheap = base({ rentPerWeek: 150, campusSlug: "usyd-camperdown" });
    expect(priceOutlierCaution(cheap, sample, "usyd-camperdown").caution).toBe("low");
    expect(priceOutlierCaution(cheap, sample.slice(0, 3), "usyd-camperdown").caution).toBeNull();
  });
  it("new since last visit: first visit marks nothing", () => {
    expect(isNewSinceVisit(base({}), null)).toBe(false);
    expect(isNewSinceVisit(base({}), "2026-12-27T00:00:00Z")).toBe(true);
    expect(isNewSinceVisit(base({}), "2026-12-29T00:00:00Z")).toBe(false);
  });
  it("enquiry pack carries source links and trust labels, no contacts", () => {
    const pack = enquiryPack([base({ sourceUrl: "https://example.com/listing" })]);
    expect(pack).toContain("https://example.com/listing");
    expect(pack).toContain("Source-checked research listing");
    expect(pack).toContain("Never pay bond");
  });
});

describe("API city + dealbreaker gates", () => {
  const req = (path: string) => new Request(`http://localhost${path}`);
  it("Sydney search returns only Sydney places; dealbreakers filter", async () => {
    process.env.NESTEGG_STAGING = "1";
    const res = await getListings(req("/api/listings?campus=usyd-camperdown&city=Sydney&max=3000"));
    const body = await res.json() as { listings: { city?: string }[]; realSourceCount: number };
    expect(body.realSourceCount).toBeGreaterThan(0); expect(body.realSourceCount).toBeLessThanOrEqual(111);
    expect(body.listings.every(l => l.city === "Sydney")).toBe(true);
    const res2 = await getListings(req("/api/listings?campus=usyd-camperdown&city=Perth&max=3000"));
    expect((await res2.json() as { listings: unknown[] }).listings).toEqual([]);
    const res3 = await getListings(req("/api/listings?campus=adelaide-cbd&city=Adelaide&ensuite=1&max=3000"));
    const body3 = await res3.json() as { listings: { ensuite?: boolean }[] };
    expect(body3.listings.every(l => l.ensuite === true)).toBe(true);
  });
  it("public demo stays read-only", async () => {
    process.env.NESTEGG_PUBLIC_DEMO = "1";
    const res = await postListing(new Request("http://localhost/api/listings",
      { method: "POST", body: JSON.stringify({ listing: {} }) }));
    expect(res.status).toBe(403);
  });
});
