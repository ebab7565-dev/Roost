import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { alertMatches, decodeShortlistShare, encodeShortlistShare, scamCheck,
  validateAlert, BOND_LEASE_CHECKLIST } from "@roost/core";
import { heatmapData, suburbStats, type HeatPin } from "./heatmap";
import { POST as monetisationPost } from "../app/api/monetisation/route";

describe("heatmap honesty", () => {
  const data = heatmapData(new Date("2026-12-28T12:00:00Z"));
  it("pins unexpired research listings; expired checks hidden", () => {
    expect(data.catalogueTotal).toBe(2028);
    expect(data.pins.length + data.excludedExpired).toBe(2028);
    // Corrected crawl-age parser (same as search): hundreds expired, not 63.
    expect(data.excludedExpired).toBe(433); // exact at 2026-12-28, core parser incl. Crawl Nd
    expect(data.exactPins + data.suburbPins).toBe(data.pins.length);
    expect(data.exactPins).toBeLessThanOrEqual(25);
  });
  it("exact pins only where a listed address was geocoded; others approximate", () => {
    for (const p of data.pins) {
      if (p.pinKind === "exact") {
        expect(p.addressPrecision).toBe("exact");
        expect(p.listedAddress).toMatch(/^\d/);
      }
      if (p.addressPrecision === "suburb") expect(p.listedAddress).toBeUndefined();
    }
    expect(data.listedAddressPins).toBeLessThanOrEqual(523);
  });
  it("checked dates are the only time axis; change needs comparable samples", () => {
    expect(data.checkedDates).toEqual(["2026-12-27", "2026-12-28", "2026-12-31"]);
    const changed = data.suburbs.filter(s => s.change);
    expect(changed.length).toBeGreaterThan(0);
    for (const s of changed) {
      expect(s.change!.fromN).toBeGreaterThanOrEqual(5);
      expect(s.change!.toN).toBeGreaterThanOrEqual(5);
      expect(s.change!.delta).toBe(s.change!.toMedian - s.change!.fromMedian);
    }
    // Thin samples never claim a change.
    const pin = (date: string, rent: number): HeatPin => ({ id: `${date}-${rent}`,
      title: "x", suburb: "Thin", city: "Melbourne", type: "room", rentPerWeek: rent,
      checkedDate: date, sourceName: "s", sourceUrl: "https://example.com",
      addressPrecision: "suburb", pinKind: "suburb", lat: 0, lng: 0 });
    expect(suburbStats([pin("2026-12-27", 200), pin("2026-12-28", 400)])[0]!.change).toBeNull();
  });
  it("suburb stats carry median, range and n", () => {
    for (const s of data.suburbs) {
      expect(s.n).toBeGreaterThan(0);
      expect(s.median).toBeGreaterThanOrEqual(s.min);
      expect(s.median).toBeLessThanOrEqual(s.max);
    }
    expect(data.cities.map(c => c.city).sort()).toEqual(
      ["Adelaide", "Brisbane", "Melbourne", "Perth", "Sydney"]);
  });
});

describe("alerts, sharing, trust", () => {
  const listing = { city: "Melbourne", suburb: "Clayton", type: "room" as const,
    rentPerWeek: 280, billsIncluded: false, estimatedBillsPerWeek: 30 };
  it("alert matching uses true weekly cost", () => {
    expect(alertMatches(listing, { city: "Melbourne", maxTrueCost: 310 })).toBe(true);
    expect(alertMatches(listing, { city: "Melbourne", maxTrueCost: 300 })).toBe(false);
    expect(alertMatches(listing, { suburb: "clayton" })).toBe(true);
    expect(validateAlert({ maxTrueCost: 10 })).toContain("alert_max_true_cost_out_of_range");
  });
  it("shortlist share carries ids only and rejects junk", () => {
    expect(encodeShortlistShare(["obs-abc", "obs-abc", "bad id!", "x@y.z"])).toBe("obs-abc");
    expect(decodeShortlistShare("obs-abc,seed-1,,bad id")).toEqual(["obs-abc", "seed-1"]);
    expect(decodeShortlistShare(null)).toEqual([]);
  });
  it("scam check escalates on classic shapes, never guarantees safety", () => {
    expect(scamCheck({}).level).toBe("low");
    expect(scamCheck({ payBeforeInspection: true }).level).toBe("high");
    expect(scamCheck({ pressureToDecideNow: true, priceVsMedianPct: -45 }).level).toBe("caution");
    expect(scamCheck({ bondWeeks: 6 }).reasons.join(" ")).toMatch(/Bond above four weeks/);
    expect(BOND_LEASE_CHECKLIST.length).toBeGreaterThanOrEqual(6);
  });
});

describe("build-all pages + demo guardrails", () => {
  const read = (p: string) => readFileSync(join(process.cwd(), "apps/web/app", p), "utf8");
  it("nav links Heatmap; pages exist with honest labels", () => {
    expect(read("layout.tsx")).toContain('href="/heatmap">Heatmap');
    expect(read("heatmap/page.tsx")).toContain("approximate suburb pins");
    expect(read("heatmap/page.tsx")).toContain("Source ↗");
    expect(read("alerts/page.tsx")).toContain("no email is sent");
    expect(read("trust/page.tsx")).toContain("Scam check");
    expect(read("account/page.tsx")).toContain("Accounts are built, not switched on");
    expect(read("operator/page.tsx")).toContain("permission not granted");
    expect(read("shortlist/page.tsx")).toContain("Copy share link");
    expect(read("shortlist/page.tsx")).toContain("Download enquiry pack");
  });
  it("monetisation writes are 403 in public demo", async () => {
    const prev = process.env.NESTEGG_PUBLIC_DEMO;
    process.env.NESTEGG_PUBLIC_DEMO = "1";
    try {
      const r = await monetisationPost(new Request("http://x/api/monetisation",
        { method: "POST", body: JSON.stringify({ kind: "promotion", listingId: "x" }) }));
      expect(r.status).toBe(403);
    } finally {
      if (prev === undefined) delete process.env.NESTEGG_PUBLIC_DEMO;
      else process.env.NESTEGG_PUBLIC_DEMO = prev;
    }
  });
});
