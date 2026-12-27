import { describe, expect, it } from "vitest";
import {
  accuracyLabel, dateFit, enquiryText, freshness, missingFields, parseMinStay, priceContext,
  searchListings, servesCampus, sourceCrawlAgeDays, stayCost, wantedDemand,
  type ListingRecord, type WantedPost,
} from "./index";

const base: ListingRecord = {
  id: "x", title: "Room in Parkville share house", suburb: "Parkville",
  campusSlug: "unimelb-parkville", campusSlugs: ["unimelb-parkville", "rmit-city"],
  type: "room", rentPerWeek: 300, billsIncluded: false, billsUnknown: true,
  estimatedBillsPerWeek: 35, availableFrom: "2027-02-01", minStay: "Minimum 6 months",
  consentStatus: "not_required", rightsStatus: "private_capture", rightToListDeclared: false,
  status: "published", createdAt: "2026-12-27T00:00:00Z", lastConfirmedAt: "2026-12-27T00:00:00Z",
  expiresAt: "2027-01-03T00:00:00Z", riskFlags: [], sourceName: "Flatmates",
  sourceCheckedAt: "2026-12-27T00:00:00Z", confidence: "medium", observationKind: "public_source",
};

describe("multi-campus serving", () => {
  it("servesCampus uses campusSlugs, falls back to primary", () => {
    expect(servesCampus(base, "rmit-city")).toBe(true);
    expect(servesCampus(base, "monash-clayton")).toBe(false);
    expect(servesCampus({ campusSlug: "deakin-burwood" }, "deakin-burwood")).toBe(true);
    expect(servesCampus({}, "deakin-burwood")).toBe(false);
  });
  it("search campus filter returns shared listings for both campuses only", () => {
    const now = new Date("2026-12-28T00:00:00Z");
    const f = { includeStagingObservations: true };
    expect(searchListings([base], { ...f, campusSlug: "rmit-city" }, now)).toHaveLength(1);
    expect(searchListings([base], { ...f, campusSlug: "unimelb-parkville" }, now)).toHaveLength(1);
    expect(searchListings([base], { ...f, campusSlug: "latrobe-bundoora" }, now)).toHaveLength(0);
  });
});

describe("what's missing + ask the poster", () => {
  it("lists unknown fields and generates copyable enquiry", () => {
    const keys = missingFields(base).map(m => m.key);
    expect(keys).toContain("bills"); expect(keys).toContain("bond");
    expect(keys).toContain("bathrooms"); expect(keys).toContain("household");
    expect(keys).not.toContain("availableFrom"); expect(keys).not.toContain("lease");
    const text = enquiryText(base);
    expect(text).toContain("Parkville"); expect(text).toContain("bond");
    expect(text).not.toMatch(/@|04\d{2}/);
  });
  it("complete listing has nothing missing", () => {
    const full = { ...base, billsUnknown: false, billsIncluded: true, bond: 1200,
      bedrooms: 4, bathrooms: 2, householdCount: 3, furnished: true };
    expect(missingFields(full)).toEqual([]);
  });
});

describe("semester total + move-in cash", () => {
  it("unknown bills become a range; bond excluded from total, in upfront", () => {
    const c = stayCost({ ...base, bond: 1200 }, 26);
    expect(c.totalLow).toBe(300 * 26); expect(c.totalHigh).toBe(350 * 26);
    expect(c.upfrontHigh).toBe(1200 + 600); expect(c.billsKnown).toBe(false);
    expect(c.notes.join(" ")).toContain("refundable");
  });
  it("bills included is a point total; unknown bond leaves upfront open", () => {
    const c = stayCost({ ...base, billsUnknown: false, billsIncluded: true }, 13);
    expect(c.totalLow).toBe(c.totalHigh); expect(c.upfrontHigh).toBeNull();
    expect(c.upfrontLow).toBe(600);
  });
  it("stated bills estimate is used as-is", () => {
    const c = stayCost({ ...base, billsUnknown: false, billsEstimateStated: true,
      estimatedBillsPerWeek: 40, bond: 900 }, 52);
    expect(c.totalLow).toBe(340 * 52); expect(c.billsKnown).toBe(true);
  });
});

describe("date fit", () => {
  it("parses minimum stays conservatively", () => {
    expect(parseMinStay({ minStay: "Minimum 6 months" }).minWeeks).toBe(26);
    expect(parseMinStay({ minStay: "3-12 months" }).minWeeks).toBe(13);
    expect(parseMinStay({ minStay: "6, 21, 27, 45 or 52 weeks" }).minWeeks).toBe(6);
    expect(parseMinStay({ minStay: "Flexible" }).minWeeks).toBe(0);
    expect(parseMinStay({ minStay: "12 months preferred" }).minWeeks).toBeNull();
    expect(parseMinStay({ minStay: "Minimum 2 weeks, to 28 Feb 2027" }).endDate).toBe("2027-02-28");
    expect(parseMinStay({}).minWeeks).toBeNull();
  });
  it("labels fits / ends early / starts late / unclear", () => {
    expect(dateFit(base, "2027-02-15", "2027-08-15").status).toBe("fits");
    expect(dateFit(base, "2027-01-15", "2027-08-15").status).toBe("starts_late");
    expect(dateFit(base, "2027-02-15", "2027-04-15").status).toBe("min_stay_too_long");
    const sublet = { ...base, type: "sublet" as const, minStay: "Minimum 2 weeks, to 28 Feb 2027",
      availableFrom: "2027-01-10" };
    expect(dateFit(sublet, "2027-01-15", "2027-06-01").status).toBe("ends_early");
    const unknown = { ...base, type: "sublet" as const, minStay: undefined, leaseWeeks: undefined };
    expect(dateFit(unknown, "2027-02-15", "2027-08-15").status).toBe("dates_unclear");
    expect(dateFit({ ...base, availableFrom: undefined }, "2027-02-15").status).toBe("dates_unclear");
  });
});

describe("price context + freshness", () => {
  const sample = Array.from({ length: 10 }, (_, i) => ({
    ...base, id: `s${i}`, rentPerWeek: 200 + i * 20, billsUnknown: false, billsIncluded: true,
  }));
  it("percentile with n shown; suppressed under n=8", () => {
    const ctx = priceContext(sample[2]!, sample, "unimelb-parkville");
    expect(ctx.suppressed).toBe(false); expect(ctx.n).toBe(10);
    expect(ctx.label).toContain("n=10".replace("n=", "")); expect(ctx.label).toContain("10 rooms");
    const small = priceContext(sample[0]!, sample.slice(0, 5), "unimelb-parkville");
    expect(small.suppressed).toBe(true); expect(small.percentile).toBeNull();
    // wrong campus sample does not count
    expect(priceContext(sample[0]!, sample, "monash-clayton").n).toBe(0);
  });
  it("flags low outliers with explanation", () => {
    const cheap = { ...base, rentPerWeek: 120, billsUnknown: false, billsIncluded: true };
    const ctx = priceContext(cheap, [...sample, cheap], "rmit-city");
    expect(ctx.outlier).toBe("low"); expect(ctx.label).toContain("verify in person");
  });
  it("freshness stale after 7 days with reason", () => {
    expect(freshness(base, new Date("2026-12-28T00:00:00Z")).stale).toBe(false);
    const stale = freshness(base, new Date("2027-01-10T00:00:00Z"));
    expect(stale.stale).toBe(true); expect(stale.label).toContain("recheck");
  });
  it("old source crawl is not 'checked today' fresh", () => {
    const old = { ...base, observationNotes: "Crawl 18 days old. Bills extra." };
    expect(sourceCrawlAgeDays(old)).toBe(18);
    const f = freshness(old, new Date("2026-12-27T00:00:00Z"));
    expect(f.days).toBe(18); expect(f.stale).toBe(true);
    expect(f.label).toContain("18 days old when checked");
    expect(accuracyLabel(old, new Date("2026-12-27T00:00:00Z"))).toContain("stale");
    expect(accuracyLabel(old, new Date("2026-12-27T00:00:00Z"))).not.toContain("checked today");
  });
  it("tied cheapest is labelled among-the-cheapest, bills caveat shown", () => {
    const tied = priceContext(sample[0]!, [...sample, { ...sample[0]!, id: "tie" }],
      "unimelb-parkville");
    expect(tied.label).toContain("Among the cheapest");
    expect(tied.label).toContain("bills estimated where not stated");
  });
});

describe("wanted-match preview (aggregate only)", () => {
  const wanted = (over: Partial<WantedPost>): WantedPost => ({
    id: Math.random().toString(), campusSlug: "monash-clayton", suburbs: [],
    maxTrueCost: 350, types: ["room"], createdAt: "2026-12-27T00:00:00Z",
    expiresAt: "2027-01-10T00:00:00Z", status: "published", ...over,
  });
  const criteria = { campusSlug: "monash-clayton", type: "room" as const,
    trueCostPerWeek: 320, availableFrom: "2027-02-01", leaseWeeks: 26 };
  it("counts only published, unexpired, matching demand", () => {
    const posts = [wanted({}), wanted({ maxTrueCost: 400 }), wanted({ maxTrueCost: 500 }),
      wanted({ status: "pending_moderation" }), wanted({ campusSlug: "rmit-city" }),
      wanted({ maxTrueCost: 300 }), wanted({ types: ["studio"] }),
      wanted({ expiresAt: "2026-12-01T00:00:00Z" })];
    const d = wantedDemand(posts, criteria, new Date("2026-12-28T00:00:00Z"));
    expect(d.count).toBe(3); expect(d.medianBudget).toBe(400);
    expect(JSON.stringify(d)).not.toContain("notes");
  });
  it("median suppressed under 3; zero is honest", () => {
    const d = wantedDemand([wanted({})], criteria, new Date("2026-12-28T00:00:00Z"));
    expect(d.count).toBe(1); expect(d.medianBudget).toBeNull();
    expect(wantedDemand([], criteria).label).toContain("No published");
  });
  it("probing cannot recover an exact budget: $50 bands only", () => {
    const posts = [wanted({ maxTrueCost: 337 })];
    const at = (cost: number) => wantedDemand(posts,
      { ...criteria, trueCostPerWeek: cost }, new Date("2026-12-28T00:00:00Z")).count;
    // Every probe inside a $50 band returns the same answer.
    expect(at(301)).toBe(at(349)); expect(at(301)).toBe(0);
    expect(at(251)).toBe(at(300)); expect(at(251)).toBe(1);
    const three = [wanted({ maxTrueCost: 337 }), wanted({ maxTrueCost: 412 }),
      wanted({ maxTrueCost: 489 })];
    expect(wantedDemand(three, { ...criteria, trueCostPerWeek: 300 },
      new Date("2026-12-28T00:00:00Z")).medianBudget).toBe(400);
  });
});
