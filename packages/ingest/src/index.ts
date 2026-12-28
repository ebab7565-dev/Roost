import { containsContactDetails, normalisePhotoImport, validateAddressPin, validateListing, type ListingInput, type ListingPhoto } from "@roost/core";
export function parseDirectForm(input: ListingInput): { ok: boolean; errors: string[]; listing?: ListingInput } {
  const errors = validateListing(input);
  return errors.length ? { ok:false, errors } : { ok:true, errors:[], listing:input };
}
/**
 * Consented relay / private capture preview. The user pastes their OWN text or a
 * link for their own comparison, or cross-posts with rights attestation.
 * Result is private_capture by default and must never auto-publish; only a
 * rights-holder confirmation moves it to moderation. No scraping is involved:
 * nothing is fetched from the link.
 */
export function parsePastedText(text: string) {
  const rent = text.match(/\$\s?(\d{2,4})\s*(?:\/|per\s*)?(?:week|wk|pw)?/i);
  const suburb = text.match(/\b(Clayton|Huntingdale|Oakleigh|Springvale|Glen Waverley|Mount Waverley|Mulgrave|Notting Hill|Caulfield|Burwood|Parkville|Brunswick|Footscray)\b/i);
  const url = text.match(/https?:\/\/[^\s)]+/i);
  const bond = text.match(/bond[^$\d]{0,12}\$?\s?(\d{3,5})/i);
  const warnings = ["preview_only_confirm_before_save", "private_capture_never_auto_publishes"];
  if (containsContactDetails(text)) warnings.push("contact_details_detected_will_be_stripped_use_relay");
  if (/pay (?:bond|deposit).{0,30}(?:before|to secure|now)/i.test(text)) warnings.push("possible_payment_before_inspection_scam_pattern");
  return {
    rightsStatus: "private_capture" as const,
    preview: {
      title: text.split(/\r?\n/).map(s => s.trim()).find(s => s.length >= 8)?.slice(0, 90),
      rentPerWeek: rent ? Number(rent[1]) : undefined,
      bond: bond ? Number(bond[1]) : undefined,
      suburb: suburb?.[1],
      billsIncluded: /bills included/i.test(text),
      furnished: /furnished/i.test(text),
      type: /sublet/i.test(text) ? "sublet" as const : /lease transfer|transfer.*lease/i.test(text) ? "lease_transfer" as const : "room" as const,
      sourceUrl: url?.[0],
    },
    warnings,
  };
}
export function parseCsv(text: string): Record<string,string>[] {
  const [header, ...rows] = text.trim().split(/\r?\n/);
  if (!header) return [];
  const cols = header.split(",").map(c => c.trim());
  return rows.filter(Boolean).map(row => {
    const vals = row.split(",").map(v => v.trim());
    return Object.fromEntries(cols.map((c,i) => [c, vals[i] ?? ""]));
  });
}
/** REAXML is a documented stub. Partner-specific parsing only after signed terms. */
export function parseReaxml(xml: string): { ok: boolean; errors: string[] } {
  if (!/<propertyList|<rental/i.test(xml)) return { ok:false, errors:["not_reaxml"] };
  return { ok:false, errors:["reaxml_parser_not_implemented"] };
}

/**
 * Staging listings refresh loop (Eb priority: real listings online,
 * continually updated and accurate; proper rights methodology pre-launch).
 * Observations are factual records from individual public pages or capture
 * imports: suburb/price/type/availability + source link + checked-at.
 * No copied photos/copy, no bulk scraping, no private-group bypass.
 * Public-source observations display only on private staging
 * (includeStagingObservations), never production mode.
 */
export interface Observation {
  title: string; suburb: string; type: string; rentPerWeek: number;
  billsIncluded?: boolean | null; billsEstimatePerWeek?: number | null;
  bond?: number | null; availableFrom?: string | null; leaseWeeks?: number | null;
  bedrooms?: number | null; bathrooms?: number | null;
  householdCount?: number | null; ageRange?: string | null; genderSplit?: string | null;
  furnished?: boolean | null; ensuite?: boolean | null;
  campusSlugs?: string[]; minStay?: string | null; leaseMonths?: number | null;
  /** Only when the source publicly lists it. Exact pins also need
   *  coordinates + geocode source; otherwise precision stays street/suburb. */
  listedAddress?: string | null;
  addressPrecision?: "exact" | "street" | "suburb" | null;
  latitude?: number | null; longitude?: number | null;
  geocodeSource?: string | null;
  sourceName: string; sourceUrl: string; checkedAt: string;
  confidence: "high" | "medium" | "low"; summary: string; notes?: string;
}
export function observationKey(o: Pick<Observation,"sourceUrl"|"suburb"|"rentPerWeek"|"type"|"title"|"listedAddress">): string {
  // One property/rate-card page can carry several distinct room types, so
  // identity is source page + title + listed address, not URL alone.
  const identity = `${o.title}|${o.listedAddress ?? ""}`.toLowerCase().replace(/\s+/g, " ").trim();
  try { const u = new URL(o.sourceUrl); return `${u.hostname}${u.pathname}|${identity}`.toLowerCase().replace(/\/$/,""); }
  catch { return `${o.suburb}|${o.type}|${o.rentPerWeek}|${identity}`.toLowerCase(); }
}
const CONFIDENCE_RANK = { high: 3, medium: 2, low: 1 } as const;
/** Dedupe by source page + room identity: newest check wins, confidence breaks ties, and
 *  campusSlugs/notes from the losing copy are preserved (union). */
export function dedupeObservations(obs: Observation[]): { kept: Observation[]; duplicates: Observation[] } {
  const seen = new Map<string, Observation>(); const duplicates: Observation[] = [];
  const ranked = [...obs].sort((a, b) =>
    b.checkedAt.localeCompare(a.checkedAt) ||
    CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence]);
  for (const o of ranked) {
    const k = observationKey(o);
    const kept = seen.get(k);
    if (!kept) { seen.set(k, { ...o, campusSlugs: o.campusSlugs ?? ["monash-clayton"] }); continue; }
    duplicates.push(o);
    kept.campusSlugs = [...new Set([...(kept.campusSlugs ?? []), ...(o.campusSlugs ?? ["monash-clayton"])])];
    if (o.notes && !(kept.notes ?? "").includes(o.notes))
      kept.notes = [kept.notes, o.notes].filter(Boolean).join(" | also: ");
  }
  return { kept: [...seen.values()], duplicates };
}
export interface RefreshChange { key: string; field: string; from: unknown; to: unknown; at: string; }
export function diffObservation(prev: Observation, next: Observation): RefreshChange[] {
  const changes: RefreshChange[] = []; const key = observationKey(next);
  for (const field of ["rentPerWeek","availableFrom","billsIncluded","bond","leaseWeeks"] as const) {
    if (prev[field] !== next[field])
      changes.push({ key, field, from: prev[field] ?? null, to: next[field] ?? null, at: next.checkedAt });
  }
  return changes;
}
/** Merge a fresh observation batch into the catalogue: newest check wins,
 *  price/availability changes logged, observations not rechecked within
 *  maxAgeDays are dropped (stale removal), duplicates collapsed. */
export function applyRefresh(existing: Observation[], incoming: Observation[],
  now = new Date(), maxAgeDays = 21): { catalogue: Observation[]; changes: RefreshChange[]; droppedStale: number; duplicates: number } {
  const { kept, duplicates } = dedupeObservations([...incoming, ...existing]);
  const prevByKey = new Map(existing.map(o => [observationKey(o), o]));
  const changes: RefreshChange[] = [];
  for (const o of incoming) {
    const prev = prevByKey.get(observationKey(o));
    if (prev && prev.checkedAt < o.checkedAt) changes.push(...diffObservation(prev, o));
  }
  const cutoff = now.getTime() - maxAgeDays * 86_400_000;
  const catalogue = kept.filter(o => new Date(o.checkedAt).getTime() >= cutoff);
  return { catalogue, changes, droppedStale: kept.length - catalogue.length, duplicates: duplicates.length };
}
export function parseObservationsJson(text: string): Observation[] {
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data)) throw new Error("observations_json_must_be_array");
  return data.filter((o): o is Observation =>
    Boolean(o) && typeof o === "object" &&
    typeof (o as Observation).sourceUrl === "string" &&
    /^https:\/\//.test((o as Observation).sourceUrl) &&
    Number((o as Observation).rentPerWeek) > 0 &&
    validateAddressPin({ listedAddress: (o as Observation).listedAddress ?? undefined,
      addressPrecision: (o as Observation).addressPrecision ?? undefined,
      latitude: (o as Observation).latitude ?? undefined,
      longitude: (o as Observation).longitude ?? undefined,
      geocodeSource: (o as Observation).geocodeSource ?? undefined }).length === 0 &&
    !containsContactDetails(JSON.stringify(o)));
}
export function parseObservationsCsv(text: string): Observation[] {
  return parseCsv(text).map(r => ({
    title: r.title ?? "", suburb: r.suburb ?? "", type: r.type ?? "room",
    rentPerWeek: Number(r.rentPerWeek), sourceName: r.sourceName ?? "CSV import",
    sourceUrl: r.sourceUrl ?? "", checkedAt: r.checkedAt ?? new Date().toISOString(),
    confidence: (["high","medium","low"].includes(r.confidence ?? "") ? r.confidence : "medium") as Observation["confidence"],
    summary: r.summary ?? "",
  })).filter(o => /^https:\/\//.test(o.sourceUrl) && o.rentPerWeek > 0);
}

/**
 * Photo importer — rights record required, four entry points:
 * direct poster upload, consented relay attestation, partner feed licence,
 * manual admin import with a rights record (plus explicit public licence).
 * Imported photos enter moderation as "pending"; only approved photos
 * render. Storage bytes/hosting are a pre-launch account decision — this
 * pipeline carries storage keys, hashes, alt text, order and cover.
 */
export interface PhotoImportResult {
  ok: boolean; errors: string[]; photos: ListingPhoto[];
  duplicatesDropped: number; queue: "photo_moderation";
}
export function importPhotos(batch: ListingPhoto[]): PhotoImportResult {
  const forced = batch.map(p => ({ ...p, moderationStatus: "pending" as const }));
  const { photos, duplicates, errors } = normalisePhotoImport(forced);
  return { ok: errors.length === 0, errors, photos,
    duplicatesDropped: duplicates.length, queue: "photo_moderation" };
}
