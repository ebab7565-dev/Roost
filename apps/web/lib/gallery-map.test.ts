import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SUBURB_CENTRES, osmEmbedUrl } from "../app/geo";
import observations from "../app/observations.json";

describe("gallery and map", () => {
  it("every observation suburb has an approximate centre for the pin", () => {
    for (const o of observations as { suburb: string; sourceUrl: string }[]) {
      expect(SUBURB_CENTRES[o.suburb], o.suburb).toBeDefined();
      expect(o.sourceUrl).toMatch(/^https:\/\//);
    }
    expect(observations).toHaveLength(138);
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
      "OpenStreetMap contributors", "photo illustrative", "galleryMain",
      "orderedPhotos", "pinPrecision", "exact address as listed",
      "Photos on source", "gallerySourceLink", "open original listing"])
      expect(card).toContain(s);
    // One gallery only: main picture area, no duplicate below.
    expect(card.match(/galleryMain/g)).toHaveLength(1);
    expect(card).not.toContain('className="gallery"');
  });
});

describe("address pin audit", () => {
  it("no observation claims an exact pin without a listed address", () => {
    for (const o of observations as { listedAddress?: string; addressPrecision?: string }[]) {
      if (o.addressPrecision === "exact") expect(o.listedAddress).toMatch(/^\d/);
    }
  });
});
