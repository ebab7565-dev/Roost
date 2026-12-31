import { describe, expect, it } from "vitest";
import {
  SEARCH_PAGE_SIZE,
  nextVisibleCount,
  showingLabel,
  visibleResults,
} from "./search-pagination";

describe("search pagination", () => {
  it("shows 24 first, then 24 more at a time", () => {
    const results = Array.from({ length: 60 }, (_, i) => i);
    expect(SEARCH_PAGE_SIZE).toBe(24);
    expect(visibleResults(results, SEARCH_PAGE_SIZE)).toHaveLength(24);
    expect(nextVisibleCount(24, 60)).toBe(48);
    expect(visibleResults(results, 48)).toHaveLength(48);
    expect(nextVisibleCount(48, 60)).toBe(60);
    expect(nextVisibleCount(60, 60)).toBe(60);
  });

  it("labels shown of total", () => {
    expect(showingLabel(24, 387)).toBe("Showing 24 of 387 listings");
    expect(showingLabel(1, 1)).toBe("Showing 1 of 1 listing");
    expect(showingLabel(0, 0)).toBe("Showing 0 of 0 listings");
  });
});
