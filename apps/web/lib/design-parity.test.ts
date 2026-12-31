import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const app = join(process.cwd(), "apps/web/app");
const read = (p: string) => readFileSync(join(app, p), "utf8");

/**
 * Element-for-element port of the workshopped Space POC design language;
 * only the colour scheme changed (tram green / warm paper / amber).
 * These contracts exist because a previous build substituted a cartoon
 * SVG illustration, proof-fact filler and Libre Franklin for the POC —
 * Eb rejected that as not the design that was workshopped.
 */
describe("POC design parity contracts", () => {
  it("banner matches POC: wordmark, four links, search/heart icons right, no campus selector", () => {
    const layout = read("layout.tsx");
    for (const label of ["All places", "Shortlist", "Compare", "Post a listing",
      "bannerIcons", "Search places", "Your shortlist"])
      expect(layout).toContain(label);
    expect((layout.split("aria-label=\"Main\"")[1] ?? "").split("</nav>")[0] ?? "").not.toContain("Room wanted");
  });
  it("home is the locked Photo variant: real photo, headline, four fields, refine, post link", () => {
    const home = read("page.tsx"); const bar = read("SearchBar.tsx");
    expect(home).toContain("A place to land, with people who fit");
    expect(home).toContain("HERO_PHOTO");
    expect(home).toContain("Have a room to fill? Post a listing");
    for (const label of ["Near", "Suburb or stop", "Listing type", "Max per week", "Refine", "Move-in date", "Max people", "Min stay (weeks)", "Max commute (min)", "Furnished", "Ensuite", "Bills included"])
      expect(bar).toContain(label);
    // No proof-fact filler, no popular/stats/how-it-works sections on home.
    for (const banned of ["proofFacts", "True weekly cost</strong>", "Ranked by PT time",
      "Scam &amp; stale", "popular", "how-it-works"])
      expect(home).not.toContain(banned);
  });
  it("real licensed photography with credits, never an illustration", () => {
    const photo = read("ListingPhoto.tsx");
    expect(photo).toContain("thumb.wikimedia.org");
    expect(photo).toContain("Drummond_Street_Terrace_Houses.jpg");
    expect(photo).toContain("Victorian_Terrace_Houses");
    expect(photo).toContain("rexness");
    expect(photo).toContain("Rexness");
    expect(photo).toContain("commons.wikimedia.org/wiki/File:");
    expect(photo).toContain("illustrative suburb");
    for (const f of ["page.tsx", "ListingCard.tsx", "layout.tsx", "ListingPhoto.tsx"]) {
      const src = read(f);
      expect(src).not.toContain("TerraceArt");
      expect(src).not.toMatch(/illustration|artwork/i);
    }
    // The retained shim (snapshot pushes cannot delete) holds no cartoon.
    expect(read("TerraceArt.tsx")).not.toContain("<svg");
  });
  it("IBM Plex Sans and Mono, not Libre Franklin", () => {
    const layout = read("layout.tsx"); const css = read("globals.css");
    expect(layout).toContain("IBM_Plex_Sans");
    expect(layout).toContain("IBM_Plex_Mono");
    expect(layout).not.toContain("Libre");
    expect(css).toContain("--font-plex-sans");
    expect(css).toContain("--font-plex-mono");
    expect(css).not.toContain("Libre");
    expect(css).not.toContain("Franklin");
  });
  it("search has filter rail, chips, four sorts, no campus selector", () => {
    const search = read("search/page.tsx");
    for (const s of ["filterRail", "Refine: dates, lease, household", "chips", "Best value (cost + commute)",
      "True weekly cost, low first", "PT time to anchor, fastest first", "Freshest first"])
      expect(search).toContain(s);
    expect(search).not.toContain("<label>Campus");
    // Count line stays plain (Showing X of Y); honesty labels live on
    // the banner and cards. First 24 shown, Show more loads the next 24,
    // map pins only for shown listings.
    expect(search).toContain("showingLabel(shown.length, results.length)");
    expect(search).not.toContain("chipBarCount"); // no Showing X of Y above the map
    expect(search).toContain("Show more");
    expect(search).toContain("<SearchMap listings={shown}");
    expect(search).not.toContain("unexpired place");
    expect(search).not.toContain("checked + recheck-by on every card");
  });
  it("card is carsales parity: photo, four specs, household box, footer type, flush Source", () => {
    const card = read("ListingCard.tsx");
    for (const s of ["galleryMain", "Source ·", "household", "heartBtn", "compareBtn",
      "Illustrative listing", "Direct listing", "compactSpecs", "cardMeta",
      "SpecIcon", "compactSpecs", "nearest public transport stop or station",
      "Estimated public transport time to ${anchor.name}", "kind=\"uni\"", "Available ${availableLabel}"])
      expect(card).toContain(s);
    // No rank eyebrow, no pill badge, suburb not repeated in the title.
    expect(card).not.toContain("best value");
    expect(card).not.toContain("badge");
    expect(card).not.toContain("{listing.suburb} — {cleanTitle(listing)}");
    expect(card).not.toContain("living there</");
    expect(card).not.toContain("tap for details");
  });
  it("compare has eight rows and best marks; shortlist has Compare these", () => {
    const compare = read("compare/page.tsx");
    for (const row of ["Rent & bills", "PT to campus", "Distance", "Value score",
      "Bed / bath", "Furnished / ensuite", "Available", "Source", "bestTag"])
      expect(compare).toContain(row);
    expect(read("shortlist/page.tsx")).toContain("Compare these");
  });
  it("uniform design layer: rounded cream cards, pill controls, no emoji", () => {
    const css = read("globals.css");
    expect(css).toContain("border-radius:20px");
    expect(css).toContain("border-radius:999px");
    expect(css).toContain(".bottomTabs");
    expect(css).not.toContain("text-transform:uppercase");
    expect(css).not.toContain("proofFacts");
    expect(css).not.toContain(".rank");
    for (const f of ["layout.tsx", "page.tsx", "ListingCard.tsx"])
      expect(read(f)).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });
});
