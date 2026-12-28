import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { osmEmbedUrl, suburbCentre } from "../app/geo";
import observations from "../app/observations.json";

describe("gallery and map", () => {
  it("every observation suburb has an approximate centre for the pin", () => {
    for (const o of observations as { suburb: string; city?: string; sourceUrl: string }[]) {
      expect(suburbCentre(o.suburb, o.city ?? "Melbourne"), `${o.city ?? "Melbourne"}:${o.suburb}`).toBeDefined();
      expect(o.sourceUrl).toMatch(/^https:\/\//);
    }
    expect(observations).toHaveLength(1585);
  });
  it("osm embed carries marker and no api key", () => {
    const url = osmEmbedUrl(-37.923, 145.12);
    expect(url).toContain("openstreetmap.org/export/embed.html");
    expect(url).toContain("marker=-37.923%2C145.12");
    expect(url).not.toMatch(/key|token/i);
  });
  it("gallery lives in the main picture area, once, with map", () => {
    const card = readFileSync(join(process.cwd(), "apps/web/app/ListingCard.tsx"), "utf8");
    for (const s of ["Previous photo", "Next photo", "galleryCount", "galleryDots",
      "ArrowLeft", "ArrowRight", "onTouchStart", "Show map", "approximate centre",
      "OpenStreetMap contributors", "Neighbourhood photo — illustrative, not the property", "galleryMain",
      "orderedPhotos", "pinPrecision", "exact address as listed",
      "gallerySourceButton", "Source ↗", "open original listing"])
      expect(card).toContain(s);
    // One gallery only: main picture area, no duplicate below.
    expect(card.match(/galleryMain/g)).toHaveLength(1);
    expect(card).not.toContain('className="gallery"');
    expect(card).not.toContain("View listing photographs");
    expect(card).not.toContain("gallerySourceLink");
  });
});

describe("address pin audit", () => {
  it("no observation claims an exact pin without a listed address", () => {
    for (const o of observations as { listedAddress?: string; addressPrecision?: string }[]) {
      if (o.addressPrecision === "exact") expect(o.listedAddress).toMatch(/^\d/);
    }
  });
});

import { SUBURB_PHOTOS } from "../app/suburbPhotos";
import { CITY_PHOTOS, galleryFor, photoFor } from "../app/ListingPhoto";
describe("neighbourhood photos", () => {
  it("every Melbourne suburb has a Commons photo set; expansion cities use licensed city sets", () => {
    const obs = observations as { suburb: string; city?: string }[];
    const suburbs = new Set(obs.filter(o => !o.city || o.city === "Melbourne").map(o => o.suburb));
    expect(suburbs.size).toBe(60);
    for (const city of ["Sydney", "Brisbane", "Perth", "Adelaide"]) {
      const set = CITY_PHOTOS[city];
      expect(set?.length, city).toBeGreaterThanOrEqual(2);
      for (const p of set!) {
        expect(p.src).toMatch(/^https:\/\/(thumb|upload)\.wikimedia\.org\//);
        expect(p.filePage).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
        expect(p.credit).toContain("Wikimedia Commons");
      }
      // A same-named suburb in another city never borrows Melbourne photos.
      expect(set!.map(p => p.src)).toContain(galleryFor("Kensington", "x", city)[0]!.src);
    }
    for (const s of suburbs) {
      const set = SUBURB_PHOTOS[s];
      expect(set?.length, s).toBeGreaterThanOrEqual(2);
      for (const p of set!) {
        expect(p.src).toMatch(/^https:\/\/(thumb|upload)\.wikimedia\.org\//);
        expect(p.filePage).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
        expect(p.credit).toContain("Wikimedia Commons");
      }
    }
  });
  it("assignment is deterministic per listing and varies within a suburb", () => {
    const a = photoFor("Clayton", "listing-a|https://example.com/a");
    expect(photoFor("Clayton", "listing-a|https://example.com/a")).toEqual(a);
    const starts = new Set(Array.from({ length: 20 }, (_, i) =>
      galleryFor("Clayton", `listing-${i}`)[0]!.src));
    expect(starts.size).toBeGreaterThan(1);
    expect(galleryFor("Clayton", "x")).toHaveLength(SUBURB_PHOTOS["Clayton"]!.length);
  });
  it("card labels neighbourhood photo and links only via Source button", () => {
    const card = readFileSync(join(process.cwd(), "apps/web/app/ListingCard.tsx"), "utf8");
    for (const s of ["Neighbourhood photo — illustrative, not the property",
      "gallerySourceButton", "Source ↗", "galleryFor(listing.suburb, seed, listing.city)"])
      expect(card).toContain(s);
  });
});
