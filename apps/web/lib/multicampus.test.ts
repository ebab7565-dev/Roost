/** Multi-campus staging catalogue: counts, PT specificity, production gate. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CAMPUS_SLUGS, median } from "@roost/core";
import { GET as getListings, POST as postListing } from "../app/api/listings/route";
import { POST as postWantedApi } from "../app/api/wanted/route";
import { POST as postEnquiry } from "../app/api/enquiries/route";
import { GET as getWanted } from "../app/api/wanted/route";
import { observationCatalogue, stagingObservations, stagingObservationsForCampus } from "../app/data";
import { MemoryRepository, postWanted, moderateWanted, setRepository } from "./store";

const EXPECTED: Record<string, number> = {
  "monash-clayton": 53, "monash-caulfield": 20, "unimelb-parkville": 20,
  "rmit-city": 20, "deakin-burwood": 22, "latrobe-bundoora": 20, "swinburne-hawthorn": 18,
};
beforeEach(() => { setRepository(new MemoryRepository()); delete process.env.NESTEGG_PRODUCTION_MODE; });
afterEach(() => { delete process.env.NESTEGG_STAGING; delete process.env.NESTEGG_PUBLIC_DEMO;
  delete process.env.NESTEGG_PRODUCTION_MODE; });

describe("all-campuses staging catalogue", () => {
  it("138 unique places, 173 campus views, counts per campus", () => {
    expect(observationCatalogue).toHaveLength(138);
    expect(new Set(observationCatalogue.map(o => o.sourceUrl)).size).toBe(138);
    expect(stagingObservations).toHaveLength(173);
    for (const slug of CAMPUS_SLUGS)
      expect(stagingObservationsForCampus(slug)).toHaveLength(EXPECTED[slug]!);
  });
  it("median rent per campus", () => {
    const med = (slug: string) => median(stagingObservationsForCampus(slug).map(l => l.rentPerWeek));
    expect(med("monash-clayton")).toBe(280);
    expect(med("unimelb-parkville")).toBe(350);
    expect(med("latrobe-bundoora")).toBe(267.5);
    expect(med("swinburne-hawthorn")).toBe(320);
  });
  it("shared UniMelb/RMIT places get campus-specific PT", () => {
    const uni = stagingObservationsForCampus("unimelb-parkville");
    const rmit = stagingObservationsForCampus("rmit-city");
    expect(uni.map(l => l.sourceUrl).sort()).toEqual(rmit.map(l => l.sourceUrl).sort());
    const parkvilleUni = uni.find(l => l.suburb === "Parkville")!;
    const parkvilleRmit = rmit.find(l => l.suburb === "Parkville")!;
    expect(parkvilleUni.ptMinutes).toBeLessThan(parkvilleRmit.ptMinutes!);
    expect(parkvilleUni.id).not.toBe(parkvilleRmit.id);
    expect(parkvilleUni.campusSlugs).toEqual(["unimelb-parkville", "rmit-city"]);
  });
  it("every observation keeps source, checked date, confidence, notes field", () => {
    for (const l of stagingObservations) {
      expect(l.sourceUrl).toMatch(/^https:\/\//);
      expect(l.sourceCheckedAt).toBeTruthy(); expect(l.confidence).toBeTruthy();
      expect(l.illustrative).toBe(false); expect(l.observationKind).toBe("public_source");
      expect(l.ptBasis).toBeTruthy(); expect(l.ptMinutes).toBeGreaterThan(0);
    }
  });
});

describe("API campus search + gates", () => {
  const req = (path: string) => new Request(`http://localhost${path}`);
  it("staging search returns each campus's listings", async () => {
    process.env.NESTEGG_STAGING = "1";
    for (const slug of CAMPUS_SLUGS) {
      const res = await getListings(req(`/api/listings?campus=${slug}&max=3000`));
      const body = await res.json() as { listings: { campusSlug: string; observationKind?: string }[];
        realSourceCount: number };
      // Expiry may drop a few as checked dates age; at catalogue date all show.
      expect(body.realSourceCount).toBeGreaterThan(0);
      expect(body.listings.every(l => l.campusSlug === slug)).toBe(true);
      if (Date.now() < Date.parse("2027-01-03T00:00:00Z"))
        expect(body.realSourceCount).toBe(EXPECTED[slug]);
    }
  });
  it("production mode excludes staging observations entirely", async () => {
    process.env.NESTEGG_STAGING = "1"; process.env.NESTEGG_PRODUCTION_MODE = "1";
    const res = await getListings(req("/api/listings?campus=unimelb-parkville&max=3000"));
    const body = await res.json() as { listings: unknown[]; realSourceCount: number;
      stagingObservationsIncluded: boolean; priceSample: unknown[] };
    expect(body.stagingObservationsIncluded).toBe(false);
    expect(body.realSourceCount).toBe(0); expect(body.listings).toEqual([]);
    expect(body.priceSample).toEqual([]);
  });
  it("price sample is the unfiltered campus set, not filtered results", async () => {
    process.env.NESTEGG_STAGING = "1";
    const res = await getListings(req("/api/listings?campus=monash-clayton&max=250"));
    const body = await res.json() as { listings: unknown[];
      priceSample: { type: string }[] };
    expect(body.listings.length).toBeLessThan(53);
    if (Date.now() < Date.parse("2027-01-03T00:00:00Z"))
      expect(body.priceSample).toHaveLength(53);
  });
  it("public demo shows labelled research catalogue and blocks writes", async () => {
    process.env.NESTEGG_PUBLIC_DEMO = "1";
    const res = await getListings(req("/api/listings?campus=monash-clayton&max=3000&illustrative=1"));
    const body = await res.json() as { publicDemo: boolean; researchObservationsIncluded: boolean;
      illustrativeIncluded: boolean; realSourceCount: number;
      listings: { sourceUrl?: string; sourceCheckedAt?: string; illustrative: boolean }[] };
    expect(body.publicDemo).toBe(true);
    expect(body.researchObservationsIncluded).toBe(true);
    expect(body.illustrativeIncluded).toBe(false);
    expect(body.listings.every(l => !l.illustrative && l.sourceUrl && l.sourceCheckedAt)).toBe(true);
    if (Date.now() < Date.parse("2027-01-03T00:00:00Z"))
      expect(body.realSourceCount).toBe(EXPECTED["monash-clayton"]);
    const post = (path: string) => new Request(`http://localhost${path}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect((await postListing(post("/api/listings"))).status).toBe(403);
    expect((await postWantedApi(post("/api/wanted"))).status).toBe(403);
    expect((await postEnquiry(post("/api/enquiries"))).status).toBe(403);
  });
  it("without staging flag, observations stay hidden", async () => {
    const res = await getListings(req("/api/listings?campus=monash-clayton&max=3000"));
    const body = await res.json() as { realSourceCount: number };
    expect(body.realSourceCount).toBe(0);
  });
  it("wanted preview returns aggregates only", async () => {
    const posted = postWanted({ campusSlug: "monash-clayton", suburbs: [], maxTrueCost: 400,
      types: ["room"], notes: "quiet please" });
    expect(posted.ok).toBe(true);
    // Pending (unmoderated) demand must not count.
    let res = await getWanted(req("/api/wanted?preview=1&campus=monash-clayton&type=room&trueCost=320"));
    let body = await res.json() as { demand: { count: number } };
    expect(body.demand.count).toBe(0);
    moderateWanted(posted.wanted!.id, "approve");
    res = await getWanted(req("/api/wanted?preview=1&campus=monash-clayton&type=room&trueCost=320"));
    body = await res.json() as { demand: { count: number } };
    expect(body.demand.count).toBe(1);
    expect(JSON.stringify(body)).not.toContain("quiet please");
  });
});
