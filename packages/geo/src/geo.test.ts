import { describe, expect, it } from "vitest";
import {
  FIXTURE_GTFS, PTV_ATTRIBUTION, PT_ESTIMATE_LABEL, WAIT_CAP_MINUTES, WALK_CAP_MINUTES,
  estimateCommute, estimateForSuburb, estimateFromStop, gtfsTimeToMinutes,
  haversineKm, nearestStop, rideMinutesBetween, validateGtfsDataset,
} from "./index";

describe("geo fixture timetable (labelled, not PTV data)", () => {
  it("fixture dataset is structurally valid GTFS shape and labelled fixture", () => {
    expect(validateGtfsDataset(FIXTURE_GTFS)).toEqual([]);
    expect(FIXTURE_GTFS.source).toBe("fixture");
    expect(FIXTURE_GTFS.feedVersion).toContain("not-ptv-data");
    expect(FIXTURE_GTFS.stops.length).toBeGreaterThanOrEqual(10);
    expect(FIXTURE_GTFS.routes.map(r => r.route_short_name)).toContain("601");
    expect(PTV_ATTRIBUTION).toContain("CC BY 4.0");
    expect(PT_ESTIMATE_LABEL).toContain("not live PTV data");
  });
  it("Clayton corridors are sane and monotonic with distance", () => {
    const clayton = estimateForSuburb("Clayton");
    const huntingdale = estimateForSuburb("Huntingdale");
    const oakleigh = estimateForSuburb("Oakleigh");
    const springvale = estimateForSuburb("Springvale");
    const glenWaverley = estimateForSuburb("Glen Waverley");
    for (const e of [clayton, huntingdale, oakleigh, springvale, glenWaverley]) {
      expect(e.basis).toBe("estimate_fixture_timetable");
      expect(e.label).toContain("estimate");
      expect(e.minutes).toBeGreaterThanOrEqual(8);
      expect(e.minutes).toBeLessThanOrEqual(45);
      expect(Math.abs(e.walkMinutes + e.waitMinutes + e.rideMinutes - e.minutes)).toBeLessThanOrEqual(0.51);
    }
    expect(clayton.minutes).toBeLessThan(huntingdale.minutes);
    expect(huntingdale.minutes).toBeLessThan(oakleigh.minutes);
    expect(oakleigh.minutes).toBeLessThan(springvale.minutes);
    expect(springvale.minutes).toBeLessThan(glenWaverley.minutes);
    expect(clayton.routeShortName).toBe("601");
    expect(clayton.nearestPtDistanceKm).toBe(0.4);
    expect(huntingdale.nearestPtDistanceKm).toBe(0.5);
    expect(clayton.nearestStop).toContain("Clayton");
    expect(glenWaverley.routeShortName).toBe("737");
  });
  it("wait is frequency/2, capped; walk is capped and flagged", () => {
    const frequent = estimateFromStop({ walkDistanceKm: 0.5, headwaySecs: 240, rideMinutes: 10, mode: "bus" });
    expect(frequent.waitMinutes).toBe(2); // 4-min headway -> 2-min expected wait
    const infrequent = estimateFromStop({ walkDistanceKm: 0.5, headwaySecs: 3600, rideMinutes: 10, mode: "bus" });
    expect(infrequent.waitMinutes).toBe(WAIT_CAP_MINUTES);
    const noService = estimateFromStop({ walkDistanceKm: 0.5, rideMinutes: 10, mode: "bus" });
    expect(noService.waitMinutes).toBe(WAIT_CAP_MINUTES);
    const farWalk = estimateFromStop({ walkDistanceKm: 5, headwaySecs: 600, rideMinutes: 10, mode: "bus" });
    expect(farWalk.walkMinutes).toBe(WALK_CAP_MINUTES);
    expect(farWalk.walkCapped).toBe(true);
    const nearWalk = estimateFromStop({ walkDistanceKm: 0.5, headwaySecs: 600, rideMinutes: 10, mode: "bus" });
    expect(nearWalk.walkMinutes).toBe(6); // 0.5 km at 5 km/h
    expect(nearWalk.walkCapped).toBe(false);
  });
  it("stop distance, nearest stop and stop_times ride minutes", () => {
    expect(haversineKm({ lat: -37.9105, lng: 145.1347 }, { lat: -37.9105, lng: 145.1347 })).toBe(0);
    const near = nearestStop(-37.906, 145.102, FIXTURE_GTFS); // Huntingdale station coords
    expect(near?.stop.stop_id).toBe("fixture-huntingdale-station");
    expect(near?.distanceKm).toBeLessThan(0.5);
    expect(rideMinutesBetween(FIXTURE_GTFS, "fixture-trip-fixture-huntingdale-station",
      "fixture-huntingdale-station", "fixture-monash-clayton-loop")).toBe(10);
    expect(rideMinutesBetween(FIXTURE_GTFS, "fixture-trip-fixture-huntingdale-station",
      "fixture-monash-clayton-loop", "fixture-huntingdale-station")).toBeUndefined();
    expect(gtfsTimeToMinutes("25:30:00")).toBe(25 * 60 + 30); // GTFS times can exceed 24h
  });
  it("unknown suburb / other campus falls back to rough, lower-confidence estimate", () => {
    const rough = estimateForSuburb("Brunswick");
    expect(rough.basis).toBe("estimate_rough_distance"); // suburb-coords model since multi-campus sprint
    expect(rough.confidence).toBe("rough");
    expect(estimateForSuburb("Clayton", "monash-caulfield").confidence).toBe("rough");
    const e = estimateCommute(3, 6);
    expect(e.minutes).toBeGreaterThan(0);
    expect(e.basis).toContain("estimate");
  });
  it("dataset validation catches broken references", () => {
    const broken = { ...FIXTURE_GTFS, trips: [...FIXTURE_GTFS.trips,
      { trip_id: "x", route_id: "nope", service_id: "s" }] };
    expect(validateGtfsDataset(broken)).toContain("gtfs_trip_unknown_route:x");
  });
});

describe("multi-campus rough estimates", () => {
  it("every catalogue suburb and campus has coordinates", async () => {
    const { CAMPUS_COORDS, SUBURB_COORDS } = await import("./index");
    expect(Object.keys(CAMPUS_COORDS)).toHaveLength(32); // 7 Melbourne + 25 expansion anchors
    for (const s of ["Parkville","Bundoora","Burwood","Hawthorn","Caulfield North","Lalor","Greensborough"])
      expect(SUBURB_COORDS[s.toLowerCase()]).toBeDefined();
  });
  it("rough estimates are campus-specific, labelled, walk+wait+ride", () => {
    const uni = estimateForSuburb("Parkville", "unimelb-parkville");
    const rmit = estimateForSuburb("Parkville", "rmit-city");
    expect(uni.basis).toBe("estimate_rough_distance");
    expect(uni.label).toContain("rough estimate");
    expect(uni.confidence).toBe("rough");
    expect(uni.minutes).toBeLessThan(rmit.minutes); // Parkville is closer to UniMelb
    expect(uni.walkMinutes + uni.waitMinutes + uni.rideMinutes).toBe(uni.minutes);
    expect(uni.distanceKm).toBeGreaterThan(0);
    expect(estimateForSuburb("Burwood", "deakin-burwood").nearestPtDistanceKm).toBeUndefined(); // walk-to-campus: nearest PT unknown
    const roughPt = estimateForSuburb("Brunswick", "unimelb-parkville");
    expect(roughPt.nearestPtDistanceKm).toBeCloseTo(0.42, 2); // modelled 5-min walk, labelled estimate
  });
  it("near-campus suburbs walk; Clayton fixture corridors preserved", () => {
    expect(estimateForSuburb("Burwood", "deakin-burwood").mode).toContain("Walk");
    expect(estimateForSuburb("Clayton", "monash-clayton").basis).toBe("estimate_fixture_timetable");
    // Same suburb, different campus: rough path, longer ride.
    expect(estimateForSuburb("Clayton", "deakin-burwood").minutes)
      .toBeGreaterThan(estimateForSuburb("Clayton", "monash-clayton").minutes);
  });
  it("unknown suburb is low-confidence, not precise", () => {
    const e = estimateForSuburb("Nowhereville", "rmit-city");
    expect(e.confidence).toBe("rough"); expect(e.label).toContain("rough");
  });
});
