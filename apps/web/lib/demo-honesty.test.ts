import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { dedupeListings, isEffectivelyExpired, searchListings,
  type ListingRecord } from "@roost/core";

const read = (f: string) => readFileSync(join(process.cwd(), "apps/web", f), "utf8");
const base = (over: Partial<ListingRecord>): ListingRecord => ({
  id: "x", title: "Room", suburb: "Clayton", city: "Melbourne",
  campusSlug: "monash-clayton", type: "room", rentPerWeek: 280,
  billsIncluded: true, estimatedBillsPerWeek: 0, ptMinutes: 12,
  consentStatus: "not_asked", rightsStatus: "private_capture",
  rightToListDeclared: false, status: "published",
  createdAt: "2026-12-28T00:00:00Z", lastConfirmedAt: "2026-12-28T00:00:00Z",
  sourceCheckedAt: "2026-12-28T00:00:00Z",
  expiresAt: "2027-01-04T00:00:00Z", riskFlags: [],
  observationKind: "public_source", sourceName: "Flatmates",
  sourceUrl: "https://example.com/1", confidence: "medium",
  description: "Room.", ...over,
} as ListingRecord);

describe("demo honesty: expiry, dedupe, stale demotion", () => {
  const now = new Date("2026-12-28T12:00:00Z");
  it("source-crawl age expires a room checked today", () => {
    const stale = base({ observationNotes: "Crawl 20 days old." });
    expect(isEffectivelyExpired(stale, now)).toBe(true);
    expect(searchListings([stale], { includeStagingObservations: true }, now)).toHaveLength(0);
  });
  it("fresh research listing survives; ageing sinks below fresh in cost sort", () => {
    const fresh = base({ id: "fresh", sourceUrl: "https://example.com/f" });
    const ageing = base({ id: "ageing", sourceUrl: "https://example.com/a",
      rentPerWeek: 270, observationNotes: "Crawl 6 days old." });
    const out = searchListings([ageing, fresh],
      { includeStagingObservations: true, sort: "cost" }, now);
    expect(out.map(l => l.id)).toEqual(["fresh", "ageing"]);
  });
  it("exact duplicates collapse, distinct operator rooms kept", () => {
    const a = base({ id: "a" });
    const dup = base({ id: "b" });
    const other = base({ id: "c", title: "Different room",
      sourceUrl: "https://example.com/2" });
    expect(dedupeListings([a, dup, other]).map(l => l.id).sort()).toEqual(["a", "c"]);
  });
  it("no household-fit overclaim; share card has no stale count; takedown email shown", () => {
    for (const f of ["app/layout.tsx", "app/opengraph-image.tsx"]) {
      expect(read(f)).not.toContain("household fit");
      expect(read(f)).not.toContain("1585");
    }
    expect(read("app/layout.tsx")).toContain("roost-au.vercel.app");
    expect(read("app/layout.tsx")).toContain("roost.rooms@gmail.com");
    expect(read("app/site-details/page.tsx")).toContain("roost.rooms@gmail.com");
  });
  it("collapsed card shows research checked/recheck; forms warn read-only first", () => {
    expect(read("app/ListingCard.tsx")).toContain("Research listing · checked");
    expect(read("app/ListingCard.tsx")).toContain("recheck by");
    for (const f of ["app/post/page.tsx", "app/wanted/page.tsx", "app/capture/page.tsx"])
      expect(read(f)).toContain("DemoNotice");
    expect(read("app/DemoNotice.tsx")).toContain("nothing you enter is submitted");
  });
});
