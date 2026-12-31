export const SEARCH_PAGE_SIZE = 24;

export function visibleResults<T>(results: T[], visibleCount: number): T[] {
  return results.slice(0, Math.max(0, visibleCount));
}

export function nextVisibleCount(visibleCount: number, total: number): number {
  return Math.min(total, visibleCount + SEARCH_PAGE_SIZE);
}

export function showingLabel(shown: number, total: number): string {
  return `Showing ${shown} of ${total} listing${total === 1 ? "" : "s"}`;
}
