import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (f: string) => readFileSync(join(process.cwd(), "apps/web", f), "utf8");

describe("heatmap interactive map", () => {
  const page = read("app/heatmap/page.tsx");
  const map = read("app/heatmap/HeatMap.tsx");
  it("uses a real tiled map, not a static scatter", () => {
    expect(page).not.toContain("Static scatter");
    expect(page).not.toContain("<svg");
    expect(map).toContain("tile.openstreetmap.org/{z}/{x}/{y}.png");
    expect(map).toContain("OpenStreetMap");
    expect(map).toContain("circleMarker");
    expect(map).toContain("fitBounds");
  });
  it("keeps exact vs approximate pins and Source in the popup", () => {
    expect(map).toContain('p.pinKind === "exact"');
    expect(map).toContain("not an exact address");
    expect(map).toContain("Source ↗");
    expect(page).toContain("approximate suburb pins");
  });
  it("leaflet is a bundled dependency, loaded browser-only", () => {
    expect(read("package.json")).toContain('"leaflet"');
    expect(map).toContain('await import("leaflet")');
  });
});
