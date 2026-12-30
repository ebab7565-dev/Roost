import { suburbCentre } from "../app/geo";
import { observationCatalogue } from "../app/data";
import { expiryDays, sourceCrawlAgeDays } from "@roost/core";

/**
 * Honest price heatmap over the research catalogue. Checked dates are the
 * only time axis: no invented history, no price index. A suburb "change"
 * is shown only when the same suburb was checked on two dates with at
 * least 5 observations each, and is labelled a sample-median change
 * between different listings, not market movement.
 */
export interface HeatPin {
  id: string; title: string; suburb: string; city: string; type: string;
  rentPerWeek: number; checkedDate: string; sourceName: string; sourceUrl: string;
  /** Only where the source publicly listed it (exact/street precision). */
  listedAddress?: string; addressPrecision: string;
  /** exact = geocoded listed address; suburb = approximate suburb centre. */
  pinKind: "exact" | "suburb"; lat: number; lng: number;
}
export interface SuburbStat {
  city: string; suburb: string; n: number; median: number; min: number; max: number;
  checkedDates: string[];
  change: { fromDate: string; toDate: string; fromMedian: number; toMedian: number;
    delta: number; fromN: number; toN: number } | null;
}
export interface CityStat { city: string; n: number; median: number; min: number; max: number;
  suburbs: number; exactPins: number; suburbPins: number }

export function medianOf(xs: number[]): number {
  const v = [...xs].sort((a, b) => a - b); const m = Math.floor(v.length / 2);
  return v.length ? (v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2) : 0;
}

/** Effective age counts source-crawl age recorded in notes, matching
 *  search expiry: expired research listings are hidden, not pinned. */
export function observationExpired(o: (typeof observationCatalogue)[number], now = new Date()): boolean {
  // Same parser as search (@roost/core): every recorded format counts,
  // e.g. "Crawl ~316 days; stale", "crawled about 26 days ago".
  const crawl = sourceCrawlAgeDays({ observationNotes: o.notes });
  const age = Math.max(0, Math.floor((now.getTime() - new Date(o.checkedAt).getTime()) / 86_400_000)) + crawl;
  const type = (["room","sublet","lease_transfer","studio","whole_property","homestay"].includes(o.type)
    ? o.type : "room") as Parameters<typeof expiryDays>[0];
  return age > expiryDays(type);
}
export function heatPins(now = new Date()): HeatPin[] {
  return observationCatalogue.filter(o => !observationExpired(o, now)).map((o, i) => {
    const city = o.city ?? "Melbourne";
    const exact = o.addressPrecision === "exact" && Boolean(o.listedAddress) &&
      o.latitude != null && o.longitude != null;
    const centre = suburbCentre(o.suburb, city);
    // Deterministic spread around the suburb centre so overlapping suburb
    // pins stay clickable. Labelled approximate; never an address.
    const angle = (i * 137.508) % 360 * Math.PI / 180;
    const radius = exact ? 0 : 0.004 + ((i * 7919) % 10) * 0.0012;
    const lat = exact ? o.latitude! : (centre?.[0] ?? 0) + Math.sin(angle) * radius;
    const lng = exact ? o.longitude! : (centre?.[1] ?? 0) + Math.cos(angle) * radius;
    return {
      id: `pin-${i}`, title: o.title, suburb: o.suburb, city, type: o.type,
      rentPerWeek: o.rentPerWeek, checkedDate: o.checkedAt.slice(0, 10),
      sourceName: o.sourceName, sourceUrl: o.sourceUrl,
      listedAddress: (o.addressPrecision === "exact" || o.addressPrecision === "street")
        ? o.listedAddress ?? undefined : undefined,
      addressPrecision: o.addressPrecision ?? "suburb",
      pinKind: exact ? "exact" as const : "suburb" as const, lat, lng,
    };
  });
}

export function suburbStats(pins: HeatPin[]): SuburbStat[] {
  const by = new Map<string, HeatPin[]>();
  for (const p of pins) {
    const k = `${p.city}:${p.suburb}`;
    by.set(k, [...(by.get(k) ?? []), p]);
  }
  return [...by.entries()].map(([k, rows]) => {
    const [city, suburb] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
    const rents = rows.map(r => r.rentPerWeek);
    const dates = [...new Set(rows.map(r => r.checkedDate))].sort();
    const perDate = dates.map(d => {
      const xs = rows.filter(r => r.checkedDate === d).map(r => r.rentPerWeek);
      return { date: d, n: xs.length, median: medianOf(xs) };
    }).filter(d => d.n >= 5);
    const change = perDate.length >= 2 ? {
      fromDate: perDate[0]!.date, toDate: perDate[perDate.length - 1]!.date,
      fromMedian: perDate[0]!.median, toMedian: perDate[perDate.length - 1]!.median,
      delta: perDate[perDate.length - 1]!.median - perDate[0]!.median,
      fromN: perDate[0]!.n, toN: perDate[perDate.length - 1]!.n,
    } : null;
    return { city, suburb, n: rows.length, median: medianOf(rents),
      min: Math.min(...rents), max: Math.max(...rents), checkedDates: dates, change };
  }).sort((a, b) => b.n - a.n || a.suburb.localeCompare(b.suburb));
}

export function cityStats(pins: HeatPin[]): CityStat[] {
  const cities = [...new Set(pins.map(p => p.city))];
  return cities.map(city => {
    const rows = pins.filter(p => p.city === city);
    const rents = rows.map(r => r.rentPerWeek);
    return { city, n: rows.length, median: medianOf(rents), min: Math.min(...rents),
      max: Math.max(...rents), suburbs: new Set(rows.map(r => r.suburb)).size,
      exactPins: rows.filter(r => r.pinKind === "exact").length,
      suburbPins: rows.filter(r => r.pinKind === "suburb").length };
  }).sort((a, b) => b.n - a.n);
}

export function heatmapData(now = new Date()) {
  const pins = heatPins(now);
  const excludedExpired = observationCatalogue.length - pins.length;
  return {
    pins, suburbs: suburbStats(pins), cities: cityStats(pins),
    checkedDates: [...new Set(pins.map(p => p.checkedDate))].sort(),
    exactPins: pins.filter(p => p.pinKind === "exact").length,
    suburbPins: pins.filter(p => p.pinKind === "suburb").length,
    listedAddressPins: pins.filter(p => p.listedAddress).length,
    catalogueTotal: observationCatalogue.length, excludedExpired,
    snapshotNote: "Snapshot of unexpired research listings by checked date only. " +
      "Expired checks (rooms/sublets 7 days, others 14, counting source-page age) are hidden. " +
      "No earlier history exists in Roost, so no trend is invented.",
  };
}
