export type RightsStatus = "private_capture" | "rights_holder_supplied" | "partner_licensed";
export type ListingType = "room" | "sublet" | "lease_transfer" | "studio" | "whole_property" | "homestay";
export type ConsentStatus = "not_asked" | "requested" | "granted" | "not_required" | "unsure";
export type GenderSplit = "M" | "F" | "M+F";
export type ListingStatus = "pending_moderation" | "published" | "rejected" | "changes_requested" | "expired" | "removed" | "private";
export const LISTING_TYPES: ListingType[] = ["room","sublet","lease_transfer","studio","whole_property","homestay"];
export const TYPE_LABELS: Record<ListingType,string> = { room:"Room", sublet:"Sublet", lease_transfer:"Lease transfer", studio:"Studio", whole_property:"Whole property", homestay:"Homestay" };
/** Photo rights pipeline. A photo may be displayed only when it has a
 *  valid rights record AND moderation approved it. */
export type PhotoRightsBasis =
  | "direct_poster_upload" | "consented_relay_attestation"
  | "partner_feed_licence" | "manual_admin_rights_record"
  | "explicit_public_licence" | "licensed_stock_illustrative";
export type PhotoModerationStatus = "pending" | "approved" | "rejected";
export interface ListingPhoto {
  id?: string;
  /** Storage key or https URL for the photo. */
  storageKey: string;
  alt: string;
  rightsBasis: PhotoRightsBasis;
  /** Licence name/URL, partner feed id, or rights-record reference. Required
   *  for partner/manual/public-licence bases. */
  licenceRef?: string;
  /** Poster/relay attestation that they hold the right to supply the photo. */
  attested?: boolean;
  moderationStatus: PhotoModerationStatus;
  /** SHA-256 hex of image bytes, for dedupe across listings. */
  photoHash?: string;
  sortOrder: number;
  isCover?: boolean;
  credit?: string;
  /** Permission record: who approved, for what scope, when, until when.
   *  All required before display (except licensed stock, licenceRef only). */
  rightsApprover?: string;
  rightsScope?: string;
  rightsGrantedAt?: string;
  rightsExpiresAt?: string;
  /** True only when the file/URL was supplied by the rights holder
   *  themselves. Never set for scraped/copied/hotlinked source photos. */
  suppliedByRightsHolder?: boolean;
  operatorId?: string;
  /** Takedown/revoke: set = never display again until re-approved. */
  revokedAt?: string;
  revokeReason?: string;
}
export interface PhotoDisplayContext {
  /** Global feature flag. Off by default everywhere. */
  featureEnabled?: boolean;
  operatorEnabled?: boolean;
  listingEnabled?: boolean;
  now?: string;
}
export interface PhotoAuditEvent {
  photoId?: string; listingId?: string; operatorId?: string;
  action: "imported_pending" | "approved" | "rejected" | "revoked" | "reinstated";
  actor: string; at: string; reason?: string;
  rightsBasis?: PhotoRightsBasis; rightsApprover?: string; rightsScope?: string;
}

export interface ListingInput {
  title: string; suburb: string; campusSlug?: string;
  /** City the place is in (Melbourne/Sydney/Brisbane/Perth/Adelaide). Suburb
   *  names repeat across cities (Kensington), so geo/photo lookups need it. */
  city?: string;
  /** All campuses this place serves (staging observations may serve two).
   *  campusSlug stays the primary/display campus for direct listings. */
  campusSlugs?: string[]; type: ListingType;
  /** Free-text minimum stay as stated at source, e.g. "Minimum 6 months".
   *  Parsed conservatively by parseMinStay; never invented. */
  minStay?: string;
  /** True when the source did not say whether bills are included. */
  billsUnknown?: boolean;
  /** True when estimatedBillsPerWeek came from the source, not our default. */
  billsEstimateStated?: boolean;
  rentPerWeek: number; billsIncluded: boolean; estimatedBillsPerWeek?: number;
  bond?: number; availableFrom?: string; leaseWeeks?: number;
  bedrooms?: number; bathrooms?: number; housemates?: number;
  householdCount?: number; ageRange?: string; genderSplit?: GenderSplit;
  furnished?: boolean; ensuite?: boolean; description?: string;
  consentStatus: ConsentStatus; rightsStatus: RightsStatus;
  sourceUrl?: string; lastConfirmedAt: string;
  rightToListDeclared?: boolean; photoNames?: string[];
  /** Rights-cleared photos only (see ListingPhoto). Observations carry none. */
  photos?: ListingPhoto[];
  operatorId?: string;
  /** Per-listing / per-operator enable for permission-gated photos. */
  photoImportEnabled?: boolean;
  operatorPhotoImportEnabled?: boolean;
  /** Address exactly as publicly listed by the source/poster, if any.
   *  Never inferred from photos, maps or neighbouring listings. */
  listedAddress?: string;
  addressPrecision?: "exact" | "street" | "suburb";
  latitude?: number; longitude?: number;
  /** e.g. "g-naf", "osm", "manual", "partner_feed". */
  geocodeSource?: string;
}
export interface ListingRecord extends ListingInput {
  id: string; status: ListingStatus; createdAt: string; expiresAt: string;
  riskFlags: string[]; duplicateOf?: string; illustrative?: boolean;
  ptMinutes?: number; ptMode?: string; distanceKm?: number; reportCount?: number;
  /** Set server-side only when flag + operator + listing enables all pass. */
  photoDisplayEnabled?: boolean;
  /** How ptMinutes was derived, e.g. fixture timetable estimate vs real GTFS. */
  ptBasis?: string; ptWalkMinutes?: number; ptWaitMinutes?: number; ptRideMinutes?: number;
  /** Estimated distance to nearest PT stop/station (model walk component). */
  nearestPtDistanceKm?: number; nearestPtStop?: string;
  /** Accuracy labelling for staging observations (real-source vs illustrative). */
  sourceName?: string; sourceCheckedAt?: string; observationNotes?: string;
  confidence?: "high" | "medium" | "low";
  observationKind?: "illustrative" | "public_source" | "direct" | "partner";
}
export type WantedStatus = "pending_moderation" | "published" | "rejected" | "changes_requested" | "expired" | "removed";
export interface WantedPost {
  id: string; campusSlug: string; suburbs: string[]; maxTrueCost: number;
  moveInBy?: string; leaseWeeks?: number; types: ListingType[]; notes?: string;
  householdPref?: string; createdAt: string; expiresAt: string; status: WantedStatus;
  reportCount?: number;
  /** Social profile (all optional except display name when supplied). */
  displayName?: string; city?: string; occupation?: string; ageRange?: string;
  lifestyle?: string; pets?: string; smoking?: string; cleanliness?: string;
  socialLevel?: string; visibility?: "public" | "matched_only";
  replyMode?: "roost_only";
}

export function trueWeeklyCost(l: Pick<ListingInput,"rentPerWeek"|"billsIncluded"|"estimatedBillsPerWeek">): number {
  if (!Number.isFinite(l.rentPerWeek) || l.rentPerWeek < 0) throw new Error("rentPerWeek must be non-negative");
  const bills = l.billsIncluded ? 0 : Math.max(0, l.estimatedBillsPerWeek ?? 35);
  return Math.round((l.rentPerWeek + bills) * 100) / 100;
}
export function rankingScore(trueCost: number, ptMinutes: number): number {
  return Math.round((trueCost + 2 * Math.max(0, ptMinutes)) * 100) / 100;
}
export function freshnessScore(lastConfirmedAt: string, now = new Date()): number {
  const days = (now.getTime() - new Date(lastConfirmedAt).getTime()) / 86_400_000;
  if (!Number.isFinite(days) || days < 0) return 0;
  return Math.max(0, Math.round(100 * Math.exp(-days / 7)));
}
/** Phase 1 expiry: rooms/sublets reconfirm within 7 days, everything else 14. */
export function expiryDays(type: ListingType): number { return type === "room" || type === "sublet" ? 7 : 14; }
export function expiresAtFor(type: ListingType, fromIso: string): string {
  return new Date(new Date(fromIso).getTime() + expiryDays(type) * 86_400_000).toISOString();
}
export function isExpired(lastConfirmedAt: string, type: ListingType, now = new Date()): boolean {
  return now.getTime() > new Date(expiresAtFor(type, lastConfirmedAt)).getTime();
}
export function canPublish(rights: RightsStatus): boolean {
  return rights === "rights_holder_supplied" || rights === "partner_licensed";
}
export function assertCanPublish(rights: RightsStatus): void {
  if (!canPublish(rights)) throw new Error("private_capture listings can never be published automatically");
}
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Obfuscated email: "name at gmail dot com", "name(at)gmail(dot)com".
const OBFUSCATED_EMAIL_RE = /\b[\w.+-]+\s*(?:\(at\)|\bat\b)\s*[\w-]+\s*(?:\(dot\)|\bdot\b|\.)\s*(?:com|net|org|edu|au|io)\b/gi;
// AU mobile (04xx xxx xxx, +61 4xx…), landline ((03) xxxx xxxx / 03 xxxx xxxx), 1300/1800.
const PHONE_RE = /(?:\+?61[\s-]?4\d{2}|04\d{2})[\s-]?\d{3}[\s-]?\d{3}\b|\(?0[2378]\)?[\s-]?\d{4}[\s-]?\d{4}\b|\b1[38]00[\s-]?\d{3}[\s-]?\d{3}\b/g;
export function containsContactDetails(text: string): boolean {
  return [EMAIL_RE, OBFUSCATED_EMAIL_RE, PHONE_RE].some(re => { re.lastIndex = 0; return re.test(text); });
}
export const CONTACT_SCRUB_PLACEHOLDER = "[contact details removed — use Roost relay]";
/**
 * Defence-in-depth scrub for text that is stored or shown (enquiry bodies,
 * report reasons, legacy wanted notes). Public submissions (listings, wanted)
 * are REJECTED when they contain contact details; scrubbing is the second
 * layer, not a licence to post them. Regex scrubbing is bypassable by
 * determined obfuscation, which is why moderation also holds wanted posts.
 */
export function scrubContactDetails(text: string): { text: string; scrubbed: boolean } {
  let scrubbed = false;
  let out = text;
  for (const re of [EMAIL_RE, OBFUSCATED_EMAIL_RE, PHONE_RE]) {
    re.lastIndex = 0;
    out = out.replace(re, () => { scrubbed = true; return CONTACT_SCRUB_PLACEHOLDER; });
  }
  return { text: out, scrubbed };
}

export interface RiskInput { rentPerWeek: number; suburbMedianRent?: number; consentStatus: ConsentStatus; duplicatePhoto?: boolean; paymentBeforeInspection?: boolean; description?: string; bond?: number; type?: ListingType; }
export function riskFlags(r: RiskInput): string[] {
  const flags: string[] = [];
  if (r.suburbMedianRent && r.rentPerWeek < r.suburbMedianRent * 0.55) flags.push("price_far_below_benchmark");
  // Discovery anchor: Clayton rooms cluster $250-$340; <$200 needs manual review.
  if (r.rentPerWeek < 120 || ((r.type === "room" || r.type === "sublet" || r.type === "lease_transfer" || r.type === "homestay") && r.rentPerWeek < 200)) flags.push("price_unusually_low");
  if (r.consentStatus === "unsure") flags.push("sublet_consent_unsure");
  if ((r.type === "sublet" || r.type === "lease_transfer") && r.consentStatus === "not_asked") flags.push("consent_not_asked");
  if (r.duplicatePhoto) flags.push("duplicate_photo");
  if (r.paymentBeforeInspection || /pay (?:bond|deposit).{0,30}(?:before|to secure|now)|transfer (?:bond|money) (?:first|now)|gift card|crypto/i.test(r.description ?? "")) flags.push("payment_before_inspection");
  if (r.description && containsContactDetails(r.description)) flags.push("contact_details_in_text");
  if (r.bond !== undefined && r.bond > r.rentPerWeek * 5) flags.push("bond_unusually_high");
  return flags;
}
export function validateListing(l: ListingInput): string[] {
  const errors: string[] = [];
  if (!l.title?.trim() || l.title.trim().length < 8) errors.push("title_too_short");
  if (!l.suburb?.trim()) errors.push("suburb_required");
  if (!LISTING_TYPES.includes(l.type)) errors.push("type_invalid");
  if (!(l.rentPerWeek > 0) || l.rentPerWeek > 3000) errors.push("rent_out_of_range");
  if (!l.billsIncluded && l.estimatedBillsPerWeek !== undefined && (l.estimatedBillsPerWeek < 0 || l.estimatedBillsPerWeek > 300)) errors.push("bills_estimate_out_of_range");
  if (l.bond !== undefined && (l.bond < 0 || l.bond > 20000)) errors.push("bond_out_of_range");
  if (!l.availableFrom || Number.isNaN(Date.parse(l.availableFrom))) errors.push("available_from_required");
  if (!l.leaseWeeks || l.leaseWeeks < 1 || l.leaseWeeks > 156) errors.push("lease_weeks_out_of_range");
  if (l.bedrooms !== undefined && (l.bedrooms < 0 || l.bedrooms > 12)) errors.push("bedrooms_out_of_range");
  if (l.bathrooms !== undefined && (l.bathrooms < 0 || l.bathrooms > 8)) errors.push("bathrooms_out_of_range");
  if (l.ageRange && !/^\d{2}\s*[–-]\s*\d{2}$/.test(l.ageRange)) errors.push("age_range_format");
  if (l.householdCount !== undefined && (l.householdCount < 0 || l.householdCount > 20)) errors.push("household_count_out_of_range");
  if (l.rightsStatus === "rights_holder_supplied" && !l.rightToListDeclared) errors.push("right_to_list_declaration_required");
  if (!["not_asked","requested","granted","not_required","unsure"].includes(l.consentStatus)) errors.push("consent_status_invalid");
  if (l.genderSplit !== undefined && !["M","F","M+F"].includes(l.genderSplit)) errors.push("gender_split_invalid");
  if ((l.title?.length ?? 0) > 120 || (l.suburb?.length ?? 0) > 60 || (l.description?.length ?? 0) > 4000) errors.push("text_too_long");
  if (l.sourceUrl && !/^https:\/\/[^\s]+$/i.test(l.sourceUrl)) errors.push("source_url_must_be_https");
  // Contact details are banned from every public text field, not just description.
  const publicText = [l.title, l.suburb, l.description, l.sourceUrl, ...(l.photoNames ?? [])].filter(Boolean).join(" ");
  if (containsContactDetails(publicText)) errors.push("contact_details_not_allowed_use_relay");
  errors.push(...validatePhotos(l.photos ?? []));
  errors.push(...validateAddressPin(l));
  return errors;
}
function norm(s: string): string { return s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); }
export function duplicateScore(a: ListingInput, b: ListingInput): number {
  let score = 0;
  if (norm(a.suburb) === norm(b.suburb)) score += 0.3;
  if (a.type === b.type) score += 0.2;
  if (Math.abs(a.rentPerWeek - b.rentPerWeek) <= 5) score += 0.25;
  const aw = new Set(norm(a.title).split(" ").filter(w => w.length > 3));
  const bw = new Set(norm(b.title).split(" ").filter(w => w.length > 3));
  const overlap = [...aw].filter(w => bw.has(w)).length;
  if (aw.size && overlap / aw.size >= 0.6) score += 0.25;
  if ((a.photoNames ?? []).some(p => (b.photoNames ?? []).includes(p))) score += 0.3;
  return Math.min(1, Math.round(score * 100) / 100);
}
export function findDuplicate(candidate: ListingInput, existing: ListingRecord[]): { id: string; score: number } | undefined {
  let best: { id: string; score: number } | undefined;
  for (const e of existing) {
    if (e.status === "removed" || e.status === "rejected") continue;
    const score = duplicateScore(candidate, e);
    if (score >= 0.75 && (!best || score > best.score)) best = { id: e.id, score };
  }
  return best;
}
/** A listing serves a campus if listed in campusSlugs, else its primary. */
export function servesCampus(l: Pick<ListingInput,"campusSlug"|"campusSlugs">, campusSlug: string): boolean {
  return l.campusSlugs?.length ? l.campusSlugs.includes(campusSlug) : l.campusSlug === campusSlug;
}
export const CAMPUS_SLUGS = ["monash-clayton","monash-caulfield","unimelb-parkville",
  "rmit-city","deakin-burwood","latrobe-bundoora","swinburne-hawthorn"] as const;
/** Every catalogue anchor slug across the five cities (2026-12-28). */
export const ANCHOR_SLUGS = [...CAMPUS_SLUGS,
  "usyd-camperdown","uts-city","unsw-kensington","macquarie-university","sydney-cbd",
  "rpa-hospital","prince-of-wales-hospital",
  "uq-st-lucia","qut-gardens-point","griffith-nathan","brisbane-cbd",
  "royal-brisbane-hospital","pa-hospital",
  "uwa-crawley","curtin-bentley","ecu-joondalup","murdoch-university","perth-cbd",
  "royal-perth-hospital","fiona-stanley-hospital",
  "adelaide-university-city","flinders-bedford-park","adelaide-cbd",
  "royal-adelaide-hospital","flinders-medical-centre"] as const;
export const CITY_NAMES = ["Melbourne","Sydney","Brisbane","Perth","Adelaide"] as const;
export interface SearchFilters {
  campusSlug?: string; suburb?: string; type?: ListingType | "any"; maxTrueCost?: number;
  /** City name (Melbourne/Sydney/Brisbane/Perth/Adelaide). */
  city?: string;
  /** Dealbreaker must-haves: unknown never passes. */
  furnishedOnly?: boolean; ensuiteOnly?: boolean; billsIncludedOnly?: boolean;
  availableBy?: string;
  /** With availableBy: hide places that state no availability date. */
  availableByHard?: boolean;
  minLeaseWeeks?: number; household?: string; maxHousehold?: number; maxPtMinutes?: number; includeIllustrative?: boolean;
  /** Private staging only: factual public-source observations with source links.
   *  Never set in production mode; proper rights methodology is pre-launch. */
  includeStagingObservations?: boolean;
  sort?: "value" | "cost" | "pt" | "freshest";
}
/** Age of the source page itself at check time, when the observation notes
 *  record it ("Crawl 18 days old", "Page crawl was 26 days old at check").
 *  A page crawled weeks before we read it is not "checked today" fresh:
 *  freshness, ranking demotion and labels must count from the crawl. */
export function sourceCrawlAgeDays(l: Pick<ListingRecord,"observationNotes">): number {
  const notes = l.observationNotes ?? "";
  // All recorded formats: "Crawl 18 days old", "Crawl ~316 days; stale",
  // "crawled about 26 days ago", "page crawl was 26 days old at check",
  // and the compact "Crawl 18d" used across the Sydney/Adelaide batches.
  const m = notes.match(/crawl(?:ed)?[^0-9]{0,16}(\d+)(?:\s*[-–]\s*\d+)?\s*(?:days?|d\b)/i);
  return m ? Number(m[1]) : 0;
}
export function checkedDaysAgo(
  l: Pick<ListingRecord,"sourceCheckedAt"|"lastConfirmedAt"|"observationNotes">,
  now = new Date()): number {
  const t = new Date(l.sourceCheckedAt ?? l.lastConfirmedAt).getTime();
  return Number.isFinite(t)
    ? Math.max(0, Math.floor((now.getTime() - t) / 86_400_000)) + sourceCrawlAgeDays(l)
    : 999;
}
/** Effective expiry counts source-crawl age: a room whose source page was
 *  already 20 days old when checked is expired, not "checked today". */
export function isEffectivelyExpired(
  l: Pick<ListingRecord,"sourceCheckedAt"|"lastConfirmedAt"|"observationNotes"|"type">,
  now = new Date()): boolean {
  return checkedDaysAgo(l, now) > expiryDays(l.type);
}
/** Collapse exact duplicates (same source, title, rent and address) and
 *  cross-posted duplicates (same exact listed address, rent, type and
 *  title), keeping the freshest/highest-confidence copy. Distinct rooms
 *  at one operator address with different titles are kept. */
export function dedupeListings(listings: ListingRecord[]): ListingRecord[] {
  const conf = { high: 3, medium: 2, low: 1 } as const;
  const byKey = new Map<string, ListingRecord>();
  for (const l of listings) {
    const title = l.title.toLowerCase().replace(/\s+/g, " ").trim();
    const addr = (l.listedAddress ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const key = l.sourceUrl
      ? `src|${l.sourceUrl}|${title}|${l.rentPerWeek}|${addr}|${l.campusSlug ?? ""}`
      : addr && l.addressPrecision === "exact"
        ? `addr|${addr}|${l.rentPerWeek}|${l.type}|${title}|${l.campusSlug ?? ""}`
        : `id|${l.id}`;
    const prev = byKey.get(key);
    if (!prev) { byKey.set(key, l); continue; }
    const fresher = (l.sourceCheckedAt ?? l.lastConfirmedAt) > (prev.sourceCheckedAt ?? prev.lastConfirmedAt);
    const betterConf = (conf[l.confidence ?? "medium"] ?? 2) > (conf[prev.confidence ?? "medium"] ?? 2);
    if (fresher || betterConf) byKey.set(key, l);
  }
  return [...byKey.values()];
}
/** Freshness score counting source-crawl age, so the number on the card
 *  agrees with the stale label beside it. */
export function freshnessScoreFor(
  l: Pick<ListingRecord,"sourceCheckedAt"|"lastConfirmedAt"|"observationNotes">,
  now = new Date()): number {
  const days = checkedDaysAgo(l, now);
  return days >= 999 ? 0 : Math.max(0, Math.round(100 * Math.exp(-days / 7)));
}
export function accuracyLabel(l: ListingRecord, now = new Date()): string {
  if (l.illustrative || l.observationKind === "illustrative") return "Illustrative — not a real listing";
  const days = checkedDaysAgo(l, now);
  const crawl = sourceCrawlAgeDays(l);
  const when = crawl > 0
    ? `source page already ${crawl} days old when checked`
    : days === 0 ? "checked today" : days === 1 ? "checked yesterday" : `checked ${days} days ago`;
  const stale = days > 7 ? " · stale, recheck needed" : "";
  return `${l.sourceName ?? "Public source"} · ${when} · ${l.confidence ?? "medium"} confidence${stale}`;
}
export function searchListings(listings: ListingRecord[], f: SearchFilters, now = new Date()): ListingRecord[] {
  const q = (f.suburb ?? "").toLowerCase().trim();
  const out = listings.filter(l => {
    if (l.rightsStatus === "private_capture" &&
        !(f.includeStagingObservations && l.observationKind === "public_source" &&
          l.status === "published" && !isEffectivelyExpired(l, now))) return false;
    if (l.illustrative) { if (!f.includeIllustrative || l.status !== "published") return false; }
    else if (l.status !== "published" || isEffectivelyExpired(l, now)) return false;
    if (f.campusSlug && !servesCampus(l, f.campusSlug)) return false;
    if (q && !l.suburb.toLowerCase().includes(q) && !l.title.toLowerCase().includes(q)) return false;
    if (f.type && f.type !== "any" && l.type !== f.type) return false;
    if (f.maxTrueCost && trueWeeklyCost(l) > f.maxTrueCost) return false;
    if (f.city && (l.city ?? "Melbourne") !== f.city) return false;
    if (f.furnishedOnly && l.furnished !== true) return false;
    if (f.ensuiteOnly && l.ensuite !== true) return false;
    if (f.billsIncludedOnly && !(l.billsIncluded && !l.billsUnknown)) return false;
    if (f.availableBy && l.availableFrom && l.availableFrom > f.availableBy) return false;
    if (f.availableBy && f.availableByHard && !l.availableFrom) return false;
    if (f.minLeaseWeeks && (l.leaseWeeks ?? 0) < f.minLeaseWeeks) return false;
    if (f.household && f.household !== "any" && l.genderSplit !== f.household) return false;
    if (f.maxHousehold && (l.householdCount === undefined || l.householdCount > f.maxHousehold)) return false;
    if (f.maxPtMinutes && (l.ptMinutes === undefined || l.ptMinutes > f.maxPtMinutes)) return false;
    return true;
  });
  const pt = (l: ListingRecord) => l.ptMinutes ?? 45;
  const deduped = dedupeListings(out);
  // Stale observations sink in every sort: ageing beyond 3 days is
  // penalised, beyond 7 days heavily. Expired ones never reach here.
  const staleDays = (l: ListingRecord) => Math.max(0, checkedDaysAgo(l, now) - 3);
  switch (f.sort ?? "value") {
    case "cost": return deduped.sort((a,b) =>
      (trueWeeklyCost(a) + staleDays(a) * 5) - (trueWeeklyCost(b) + staleDays(b) * 5));
    case "pt": return deduped.sort((a,b) =>
      (pt(a) + staleDays(a) * 3) - (pt(b) + staleDays(b) * 3));
    case "freshest": return deduped.sort((a,b) =>
      checkedDaysAgo(a, now) - checkedDaysAgo(b, now) ||
      trueWeeklyCost(a) - trueWeeklyCost(b));
    default: return deduped.sort((a,b) =>
      (rankingScore(trueWeeklyCost(a), pt(a)) + staleDays(a) * 5) -
      (rankingScore(trueWeeklyCost(b), pt(b)) + staleDays(b) * 5));
  }
}
export function validateWanted(w: Partial<WantedPost>): string[] {
  const e: string[] = [];
  if (!w.campusSlug || !/^[a-z0-9-]+$/.test(w.campusSlug)) e.push("campus_required");
  if (!w.maxTrueCost || w.maxTrueCost < 50 || w.maxTrueCost > 3000) e.push("budget_out_of_range");
  if (w.types && w.types.some(t => !LISTING_TYPES.includes(t))) e.push("type_invalid");
  if ((w.suburbs?.length ?? 0) > 8 || (w.suburbs ?? []).some(s => !s.trim() || s.length > 60)) e.push("suburbs_invalid");
  if (w.moveInBy && Number.isNaN(Date.parse(w.moveInBy))) e.push("move_in_by_invalid");
  if (w.leaseWeeks !== undefined && (w.leaseWeeks < 1 || w.leaseWeeks > 156)) e.push("lease_weeks_out_of_range");
  const profileText = [w.displayName,w.city,w.occupation,w.ageRange,w.lifestyle,w.pets,w.smoking,w.cleanliness,w.socialLevel];
  const publicText = [w.notes, w.householdPref, ...profileText, ...(w.suburbs ?? [])].filter(Boolean).join(" ");
  if (containsContactDetails(publicText)) e.push("contact_details_not_allowed_use_relay");
  if ((w.notes?.length ?? 0) > 1000 || (w.householdPref?.length ?? 0) > 200) e.push("text_too_long");
  if (profileText.some(x => (x?.length ?? 0) > 160)) e.push("profile_text_too_long");
  if (w.visibility && !["public","matched_only"].includes(w.visibility)) e.push("visibility_invalid");
  if (w.replyMode && w.replyMode !== "roost_only") e.push("reply_mode_invalid");
  return e;
}
/** Relay enquiry validation. The reply address is relay-only and never shown
 *  publicly; contact details inside the message body are scrubbed by the
 *  store before storage so the relay cannot be bypassed. */
export function validateEnquiry(message: string, replyTo: string): string[] {
  const e: string[] = [];
  if (message.trim().length < 10) e.push("message_too_short");
  if (message.length > 2000) e.push("message_too_long");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(replyTo.trim())) e.push("reply_email_required_for_relay");
  return e;
}
export function wantedMatches(w: WantedPost, listings: ListingRecord[], now = new Date()): ListingRecord[] {
  return searchListings(listings, { campusSlug: w.campusSlug, maxTrueCost: w.maxTrueCost, availableBy: w.moveInBy, minLeaseWeeks: w.leaseWeeks, includeStagingObservations: true }, now)
    .filter(l => (!w.types.length || w.types.includes(l.type)) &&
      (!w.suburbs.length || w.suburbs.some(s => l.suburb.toLowerCase() === s.toLowerCase())));
}
export function toggleId(ids: string[], id: string, cap = Infinity): string[] {
  if (ids.includes(id)) return ids.filter(x => x !== id);
  return ids.length >= cap ? ids : [...ids, id];
}
export const COMPARE_CAP = 4;
export function rateLimitAllows(timestamps: number[], nowMs: number, limit: number, windowMs: number): boolean {
  return timestamps.filter(t => nowMs - t < windowMs).length < limit;
}
export function reconfirmTokenUsable(record: { expiresAt: string; usedAt?: string }, now = new Date()): boolean {
  return !record.usedAt && now.getTime() <= new Date(record.expiresAt).getTime();
}

// ---------------------------------------------------------------------------
// Sprint features (2026-12-27): what's-missing/ask-the-poster, semester
// total + move-in cash, date-fit, price context + freshness, wanted-match
// preview. All pure functions over data Roost already holds. Unknowns stay
// unknown: ranges and "not stated", never a faked precise number.
// ---------------------------------------------------------------------------

export interface MissingField { key: string; label: string; question: string; }
/** Fields a student needs that this listing does not state. */
export function missingFields(l: ListingRecord): MissingField[] {
  const out: MissingField[] = [];
  const add = (key: string, label: string, question: string) => out.push({ key, label, question });
  if (l.billsUnknown) add("bills", "Whether bills are included",
    "Are bills (electricity, gas, water, internet) included in the rent, and if not, roughly what do they cost per week?");
  else if (!l.billsIncluded && !l.billsEstimateStated) add("bills", "Bills cost per week",
    "Bills aren't included — roughly what do they cost per week?");
  if (l.bond === undefined) add("bond", "Bond amount", "How much is the bond, and is it lodged with the RTBA?");
  if (!l.availableFrom) add("availableFrom", "Available-from date", "What date is the place available from?");
  if (!l.leaseWeeks && !l.minStay) add("lease", "Minimum stay / lease length",
    "What is the minimum stay, and is there a fixed end date?");
  if (l.bedrooms === undefined) add("bedrooms", "Bedrooms in the property", "How many bedrooms does the property have in total?");
  if (l.bathrooms === undefined) add("bathrooms", "Bathrooms", "How many bathrooms are there, and would I share one?");
  if ((l.type === "room" || l.type === "sublet" || l.type === "homestay") && l.householdCount === undefined)
    add("household", "Who lives there", "How many people live there now, and are they students?");
  if (l.furnished === undefined) add("furnished", "Furnished or not", "Is the room furnished (bed, desk, wardrobe)?");
  if ((l.type === "sublet" || l.type === "lease_transfer") &&
      (l.consentStatus === "not_asked" || l.consentStatus === "unsure"))
    add("consent", "Landlord/agent consent", "Has the landlord or agent agreed to the sublet/transfer?");
  return out;
}
/** Copyable enquiry text. No messaging backend; student pastes it at source. */
export function enquiryText(l: ListingRecord): string {
  const missing = missingFields(l);
  const lines = [
    `Hi, I saw your ${TYPE_LABELS[l.type].toLowerCase()} in ${l.suburb} ($${l.rentPerWeek}/week)${l.sourceName ? ` on ${l.sourceName}` : ""} and I'm interested.`,
    "Is it still available? Could I arrange an inspection?",
  ];
  if (missing.length) {
    lines.push("A few things the listing didn't state:");
    for (const m of missing) lines.push(`- ${m.question}`);
  }
  lines.push("Thanks!");
  return lines.join("\n");
}

export interface StayCost {
  weeks: number; weeklyLow: number; weeklyHigh: number;
  totalLow: number; totalHigh: number;
  /** Bond (refundable) + first 2 weeks' rent, the usual upfront ask. */
  upfrontLow: number; upfrontHigh: number | null; // null = bond not stated
  bondKnown: boolean; billsKnown: boolean; notes: string[];
}
export const STAY_WEEK_OPTIONS = [13, 26, 39, 52] as const;
/** Semester total + move-in cash. Bond is refundable and excluded from the
 *  stay total. Unknown bills become a range, never a point estimate. */
export function stayCost(l: Pick<ListingRecord,
  "rentPerWeek"|"billsIncluded"|"billsUnknown"|"billsEstimateStated"|"estimatedBillsPerWeek"|"bond">,
  weeks: number): StayCost {
  const notes: string[] = [];
  let billsLow = 0, billsHigh = 0, billsKnown = true;
  if (l.billsUnknown) { billsLow = 0; billsHigh = 50; billsKnown = false;
    notes.push("Bills not stated: range assumes $0–$50/week."); }
  else if (l.billsIncluded) notes.push("Bills included in rent.");
  else if (l.billsEstimateStated && l.estimatedBillsPerWeek !== undefined) {
    billsLow = billsHigh = l.estimatedBillsPerWeek;
    notes.push(`Bills estimated at $${l.estimatedBillsPerWeek}/week by the source.`);
  } else { billsLow = 20; billsHigh = 50; billsKnown = false;
    notes.push("Bills extra, amount not stated: range assumes $20–$50/week."); }
  const weeklyLow = l.rentPerWeek + billsLow, weeklyHigh = l.rentPerWeek + billsHigh;
  const bondKnown = l.bond !== undefined;
  if (!bondKnown) notes.push("Bond not stated — ask before budgeting move-in cash.");
  notes.push("Bond is refundable and excluded from the stay total. Upfront assumes bond + first 2 weeks' rent.");
  return { weeks, weeklyLow, weeklyHigh,
    totalLow: weeklyLow * weeks, totalHigh: weeklyHigh * weeks,
    upfrontLow: 2 * l.rentPerWeek + (l.bond ?? 0),
    upfrontHigh: bondKnown ? 2 * l.rentPerWeek + (l.bond ?? 0) : null,
    bondKnown, billsKnown, notes };
}

export interface MinStay { minWeeks: number | null; endDate: string | null; flexible: boolean; }
/** Conservative parse of free-text minimum stay. "Preferred", trimester and
 *  waitlist wording return unknown rather than a guessed number. */
export function parseMinStay(l: Pick<ListingRecord,"minStay"|"leaseWeeks"|"availableFrom">): MinStay {
  const text = (l.minStay ?? "").trim();
  let endDate: string | null = null;
  const endMatch = text.match(/\b(?:to|until|ends?)\s+(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{4})/i);
  if (endMatch) {
    const months = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
    const m = months.indexOf(endMatch[2]!.slice(0, 3).toLowerCase()) + 1;
    endDate = `${endMatch[3]}-${String(m).padStart(2, "0")}-${String(Number(endMatch[1])).padStart(2, "0")}`;
  }
  if (!endDate && l.leaseWeeks && l.availableFrom && Number.isFinite(Date.parse(l.availableFrom)))
    endDate = new Date(Date.parse(l.availableFrom) + l.leaseWeeks * 7 * 86_400_000).toISOString().slice(0, 10);
  if (/^flexible/i.test(text)) return { minWeeks: 0, endDate, flexible: true };
  if (/preferred|trimester|waitlist|bookings/i.test(text)) return { minWeeks: null, endDate, flexible: false };
  const weekOptions = text.match(/([\d,\s]+(?:or\s+\d+)?)\s*weeks/i);
  if (weekOptions && /,|or/.test(weekOptions[1]!)) {
    const nums = weekOptions[1]!.match(/\d+/g)?.map(Number) ?? [];
    if (nums.length) return { minWeeks: Math.min(...nums), endDate, flexible: false };
  }
  const range = text.match(/(\d+)\s*[-–]\s*\d+\s*(months?|weeks?)/i);
  if (range) return { minWeeks: /month/i.test(range[2]!) ? Math.round(Number(range[1]) * 52 / 12) : Number(range[1]),
    endDate, flexible: false };
  const single = text.match(/(?:minimum|min\.?|at least)?\s*(\d+)\s*(months?|weeks?)/i);
  if (single && /minimum|min|at least|^\d/i.test(text))
    return { minWeeks: /month/i.test(single[2]!) ? Math.round(Number(single[1]) * 52 / 12) : Number(single[1]),
      endDate, flexible: false };
  if (l.leaseWeeks) return { minWeeks: l.leaseWeeks, endDate, flexible: false };
  return { minWeeks: null, endDate, flexible: false };
}

export type DateFitStatus = "fits" | "ends_early" | "starts_late" | "min_stay_too_long" | "dates_unclear";
export interface DateFit { status: DateFitStatus; label: string; reason: string; }
/** Does this place cover the student's dates? Unknown never reads as fits
 *  for fixed-term types (sublet/transfer) with no stated end date. */
export function dateFit(l: ListingRecord, moveIn: string, moveOut?: string): DateFit {
  const unclear = (reason: string): DateFit => ({ status: "dates_unclear", label: "Dates unclear", reason });
  if (!moveIn || Number.isNaN(Date.parse(moveIn))) return unclear("Enter your move-in date to check.");
  if (!l.availableFrom) return unclear("Available-from date not stated — ask the poster.");
  if (l.availableFrom > moveIn) return { status: "starts_late", label: "Starts after your move-in",
    reason: `Available ${l.availableFrom}, after your ${moveIn} move-in.` };
  const { minWeeks, endDate } = parseMinStay(l);
  if (moveOut && !Number.isNaN(Date.parse(moveOut))) {
    const weeks = (Date.parse(moveOut) - Date.parse(moveIn)) / (7 * 86_400_000);
    if (endDate && endDate < moveOut) return { status: "ends_early", label: "Ends early",
      reason: `Stated end ${endDate} is before your ${moveOut} move-out.` };
    // 1-week tolerance: "6 months" from 15 Feb ends 15 Aug (25.9 weeks).
    if (minWeeks !== null && weeks < minWeeks - 1) return { status: "min_stay_too_long",
      label: "Minimum stay longer than your dates",
      reason: `Minimum stay is about ${minWeeks} weeks; your dates are ${Math.round(weeks)} weeks.` };
    if (!endDate && (l.type === "sublet" || l.type === "lease_transfer"))
      return unclear("No end date stated for this fixed-term place — ask the poster.");
    if (minWeeks === null) return unclear("Minimum stay not stated — ask the poster.");
    return { status: "fits", label: "Fits your dates",
      reason: `Available ${l.availableFrom}${endDate ? `, stated end ${endDate}` : ", no end date stated"}.` };
  }
  return { status: "fits", label: "Fits your move-in",
    reason: `Available ${l.availableFrom}. Add a move-out date to check the full stay.` };
}

export interface PriceContext {
  n: number; suppressed: boolean; percentile: number | null; median: number | null;
  outlier: "low" | "high" | null; label: string;
}
export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}
/** Compact same-campus sample item for price context. The API sends the
 *  UNFILTERED campus sample in this shape: percentile vs the user's
 *  filtered results would be biased (e.g. "cheapest near campus" inside a
 *  max-$300 search) and mislabelled. */
export type PriceSampleItem = Pick<ListingRecord,
  "type"|"campusSlug"|"campusSlugs"|"illustrative"|"rentPerWeek"|"billsIncluded"|"estimatedBillsPerWeek">;
/** Percentile vs same-campus, same-type sample. Suppressed under n=8:
 *  a percentile on five listings is false precision. */
export function priceContext(l: ListingRecord, sample: PriceSampleItem[], campusSlug: string): PriceContext {
  const peers = sample.filter(x => x.type === l.type && servesCampus(x, campusSlug) && !x.illustrative);
  const costs = peers.map(trueWeeklyCost);
  const n = costs.length;
  if (n < 8) return { n, suppressed: true, percentile: null, median: median(costs), outlier: null,
    label: `Too few comparable ${TYPE_LABELS[l.type].toLowerCase()}s near this campus to rank price (n=${n}).` };
  const cost = trueWeeklyCost(l);
  const below = costs.filter(c => c < cost).length;
  const percentile = Math.round((below / n) * 100);
  const med = median(costs)!;
  const outlier = cost < med * 0.6 ? "low" : cost > med * 1.8 ? "high" : null;
  const cheaperThan = Math.round(((n - 1 - below) / n) * 100);
  const tiedCheapest = costs.filter(c => c === cost).length > 1;
  const rank = below === 0 ? (tiedCheapest ? `Among the cheapest of ${n}` : `Cheapest of ${n}`)
    : below >= n - 1 ? `Priciest of ${n}`
    : `Cheaper than ${cheaperThan}% of ${n}`;
  return { n, suppressed: false, percentile, median: med, outlier,
    label: `${rank} ${TYPE_LABELS[l.type].toLowerCase()}s near this campus ` +
      `(median true cost $${Math.round(med)}/week; bills estimated where not stated).` +
      (outlier === "low" ? " Well below the median — verify in person before paying anything."
        : outlier === "high" ? " Well above the median — check what justifies it." : "") };
}
export interface Freshness { days: number; stale: boolean; label: string; }
export function freshness(l: ListingRecord, now = new Date()): Freshness {
  const days = checkedDaysAgo(l, now);
  const stale = days > 7;
  const crawl = sourceCrawlAgeDays(l);
  const when = crawl > 0
    ? `source page was ${crawl} days old when checked (${days} days ago in total)`
    : days === 0 ? "checked today" : days === 1 ? "checked yesterday" : `checked ${days} days ago`;
  return { days, stale, label: stale
    ? `${when} — stale: price and availability may have changed, recheck on the source.`
    : `${when} — recent, but still confirm on the source.` };
}

export interface WantedDemandCriteria {
  campusSlug: string; type: ListingType; trueCostPerWeek: number;
  availableFrom?: string; leaseWeeks?: number;
}
export interface WantedDemand { count: number; medianBudget: number | null; label: string; }
/** Aggregate-only demand preview for posters. Counts published, unexpired
 *  wanted posts whose budget/type/date this listing would satisfy. Returns
 *  no identities, notes or contact details; median budget suppressed n<3.
 *  Privacy: the preview endpoint is unauthenticated, so exact counts at an
 *  exact price would let anyone binary-search an individual seeker's
 *  budget. The listing cost is therefore rounded UP to a $50 band and the
 *  median rounded to $50 — probing can only ever learn a $50 band. */
export function wantedDemand(wanted: WantedPost[], c: WantedDemandCriteria, now = new Date()): WantedDemand {
  const bandedCost = Math.ceil(c.trueCostPerWeek / 50) * 50;
  const matches = wanted.filter(w =>
    w.status === "published" && new Date(w.expiresAt).getTime() > now.getTime() &&
    w.campusSlug === c.campusSlug &&
    bandedCost <= w.maxTrueCost &&
    (!w.types.length || w.types.includes(c.type)) &&
    (!w.moveInBy || !c.availableFrom || c.availableFrom <= w.moveInBy) &&
    (!w.leaseWeeks || !c.leaseWeeks || c.leaseWeeks >= w.leaseWeeks));
  const count = matches.length;
  const rawMedian = count >= 3 ? median(matches.map(w => w.maxTrueCost)) : null;
  return { count,
    medianBudget: rawMedian === null ? null : Math.round(rawMedian / 50) * 50,
    label: count === 0
      ? "No published room-wanted posts match this place yet. Demand shown here is aggregate only, in $50 budget bands."
      : `${count} published room-wanted post${count === 1 ? "" : "s"} match this campus, type and dates at this $50 budget band (aggregate only, no identities).` };
}

// ---------------------------------------------------------------------------
// Trust, freshness and dealbreakers (2026-12-28 expansion debate verdict:
// freshness/trust/shortlist quality before geographic scale). These labels
// must never overclaim: a research observation is "source-checked", never
// "verified available"; only a consented direct listing is poster-confirmed.
// ---------------------------------------------------------------------------
export type TrustTier = "poster_confirmed" | "source_checked" | "illustrative";
export interface TrustLabel { tier: TrustTier; label: string; detail: string }
export function trustTier(l: ListingRecord): TrustLabel {
  if (l.illustrative || l.observationKind === "illustrative")
    return { tier: "illustrative", label: "Illustrative — not a real place",
      detail: "Seed data for layout only. Nothing here is available to rent." };
  if (l.observationKind === "public_source")
    return { tier: "source_checked", label: "Source-checked research listing",
      detail: "Facts were read from the linked public source on the checked date. " +
        "The poster has not confirmed availability to Roost — confirm price, " +
        "availability and photos at the source before paying anything." };
  if (l.consentStatus === "granted" || l.rightsStatus === "rights_holder_supplied" ||
      l.rightsStatus === "partner_licensed")
    return { tier: "poster_confirmed", label: "Poster-confirmed listing",
      detail: "Posted to Roost by the rights holder or a licensed partner and moderated." };
  return { tier: "source_checked", label: "Unconfirmed listing",
    detail: "Consent not yet confirmed — treat as unverified and inspect in person." };
}

export interface FreshnessState {
  checkedDate: string | null; expiresDate: string; daysLeft: number;
  state: "fresh" | "ageing" | "stale" | "expired"; label: string;
}
/** Checked date + recheck-by (expiry) date, counting source-crawl age. */
export function freshnessState(l: ListingRecord, now = new Date()): FreshnessState {
  const days = checkedDaysAgo(l, now);
  const total = expiryDays(l.type);
  const daysLeft = total - days;
  const checkedDate = (l.sourceCheckedAt ?? l.lastConfirmedAt)?.slice(0, 10) ?? null;
  const checkedMs = new Date(l.sourceCheckedAt ?? l.lastConfirmedAt).getTime();
  const expiresDate = Number.isFinite(checkedMs)
    ? new Date(checkedMs + (total - sourceCrawlAgeDays(l)) * 86_400_000).toISOString().slice(0, 10)
    : new Date(now.getTime() + daysLeft * 86_400_000).toISOString().slice(0, 10);
  const state = daysLeft < 0 ? "expired" : days > 7 ? "stale" : days > 3 ? "ageing" : "fresh";
  const label = state === "expired"
    ? `Checked ${checkedDate} · recheck overdue — may be gone or repriced`
    : `Checked ${checkedDate} · recheck by ${expiresDate} (${daysLeft} day${daysLeft === 1 ? "" : "s"} left)`;
  return { checkedDate, expiresDate, daysLeft, state, label };
}

/** Price-outlier caution vs same-anchor, same-type peers. Works from n=5
 *  (new cities are thin) but always names the sample size; below that it
 *  says so instead of inventing a benchmark. */
export interface PriceCaution { caution: "low" | "high" | null; label: string | null }
export function priceOutlierCaution(
  l: ListingRecord, sample: PriceSampleItem[], campusSlug: string): PriceCaution {
  const peers = sample.filter(x => x.type === l.type && servesCampus(x, campusSlug) && !x.illustrative);
  const costs = peers.map(trueWeeklyCost);
  if (costs.length < 5) return { caution: null, label: null };
  const med = median(costs)!;
  const cost = trueWeeklyCost(l);
  if (cost < med * 0.6)
    return { caution: "low", label:
      `Well below similar places here (median $${Math.round(med)}/wk, n=${costs.length}) — ` +
      "verify in person and never prepay; too-cheap is the classic scam shape." };
  if (cost > med * 1.8)
    return { caution: "high", label:
      `Well above similar places here (median $${Math.round(med)}/wk, n=${costs.length}) — ` +
      "check what justifies it (ensuite, bills, lease length) before enquiring." };
  return { caution: null, label: null };
}

/** Arrangement + bond in plain words, e.g. "Room in share house · bond
 *  $1,200 (about 3.2 weeks' rent) · bills extra". Unknown stays unknown. */
export function arrangementLabel(l: ListingRecord): string {
  const kind = l.type === "room" ? "Room in a share place"
    : l.type === "sublet" ? "Sublet (fixed term, check landlord consent)"
    : l.type === "lease_transfer" ? "Lease transfer (check landlord/agent consent)"
    : l.type === "studio" ? "Studio (self-contained)"
    : l.type === "homestay" ? "Spare room / homestay"
    : "Whole property";
  const bond = l.bond === undefined ? "bond not stated — ask"
    : l.bond === 0 ? "no bond stated as $0 — confirm"
    : `bond $${l.bond.toLocaleString("en-AU")} (about ${(l.bond / l.rentPerWeek).toFixed(1)} weeks' rent)`;
  const bills = l.billsUnknown ? "bills not stated"
    : l.billsIncluded ? "bills included"
    : `bills extra (~$${l.estimatedBillsPerWeek ?? 35}/wk est.)`;
  return `${kind} · ${bond} · ${bills}`;
}

export interface Dealbreakers {
  furnishedOnly?: boolean; ensuiteOnly?: boolean; billsIncludedOnly?: boolean;
  /** Hide places whose availability is unknown or after this date. */
  availableBy?: string;
}
/** Hard filters: a place that does not state the must-have fails it.
 *  Unknown never passes a dealbreaker — that is the point of one. */
export function matchesDealbreakers(l: ListingRecord, d: Dealbreakers): boolean {
  if (d.furnishedOnly && l.furnished !== true) return false;
  if (d.ensuiteOnly && l.ensuite !== true) return false;
  if (d.billsIncludedOnly && !(l.billsIncluded && !l.billsUnknown)) return false;
  if (d.availableBy && (!l.availableFrom || l.availableFrom > d.availableBy)) return false;
  return true;
}

/** New since the visitor's last visit to this anchor (local only). First
 *  visit (no timestamp) marks nothing new. */
export function isNewSinceVisit(l: ListingRecord, lastVisitIso: string | null): boolean {
  if (!lastVisitIso) return false;
  const checked = Date.parse(l.sourceCheckedAt ?? l.lastConfirmedAt);
  const last = Date.parse(lastVisitIso);
  return Number.isFinite(checked) && Number.isFinite(last) && checked > last;
}

/** One copyable enquiry pack for a whole shortlist: summary lines, source
 *  links and the per-place questions, so a seeker can work through sources
 *  in one sitting. No contact details are included or sent by Roost. */
export function enquiryPack(listings: ListingRecord[]): string {
  const lines = [`Roost enquiry pack — ${listings.length} place${listings.length === 1 ? "" : "s"}`,
    "Confirm availability, price and photos at each source. Never pay bond or rent before inspecting.", ""];
  listings.forEach((l, i) => {
    lines.push(`${i + 1}. ${l.title} — ${l.suburb}${l.city ? `, ${l.city}` : ""}`);
    lines.push(`   True cost about $${Math.round(trueWeeklyCost(l))}/week · ${arrangementLabel(l)}`);
    lines.push(`   ${trustTier(l).label} · ${freshnessState(l).label}`);
    if (l.sourceUrl) lines.push(`   Source: ${l.sourceUrl}`);
    const missing = missingFields(l);
    if (missing.length) {
      lines.push("   Ask:");
      for (const m of missing) lines.push(`   - ${m.question}`);
    }
    lines.push("");
  });
  return lines.join("\n").trimEnd();
}

// ---------------------------------------------------------------------------
// Photo importer: rights record required.
// ---------------------------------------------------------------------------
const PHOTO_BASES: PhotoRightsBasis[] = ["direct_poster_upload",
  "consented_relay_attestation", "partner_feed_licence",
  "manual_admin_rights_record", "explicit_public_licence",
  "licensed_stock_illustrative"];
export function validatePhoto(p: ListingPhoto): string[] {
  const e: string[] = [];
  if (!p.storageKey?.trim()) e.push("photo_storage_key_required");
  else if (/^https?:\/\//i.test(p.storageKey) && !/^https:\/\//i.test(p.storageKey))
    e.push("photo_url_must_be_https");
  if (!p.alt?.trim() || p.alt.trim().length < 8) e.push("photo_alt_text_required");
  if ((p.alt?.length ?? 0) > 200) e.push("photo_alt_text_too_long");
  if (!PHOTO_BASES.includes(p.rightsBasis)) e.push("photo_rights_basis_invalid");
  if ((p.rightsBasis === "direct_poster_upload" ||
       p.rightsBasis === "consented_relay_attestation") && !p.attested)
    e.push("photo_rights_attestation_required");
  if ((p.rightsBasis === "partner_feed_licence" ||
       p.rightsBasis === "manual_admin_rights_record" ||
       p.rightsBasis === "explicit_public_licence") && !p.licenceRef?.trim())
    e.push("photo_licence_reference_required");
  if (!["pending", "approved", "rejected"].includes(p.moderationStatus))
    e.push("photo_moderation_status_invalid");
  if (p.photoHash !== undefined && !/^[a-f0-9]{64}$/i.test(p.photoHash))
    e.push("photo_hash_must_be_sha256_hex");
  if (!Number.isInteger(p.sortOrder) || p.sortOrder < 0) e.push("photo_sort_order_invalid");
  for (const [v, code] of [[p.rightsGrantedAt, "photo_rights_granted_at_invalid"],
      [p.rightsExpiresAt, "photo_rights_expiry_invalid"],
      [p.revokedAt, "photo_revoked_at_invalid"]] as const)
    if (v !== undefined && Number.isNaN(Date.parse(v))) e.push(code);
  if (p.rightsGrantedAt && p.rightsExpiresAt &&
      Date.parse(p.rightsExpiresAt) <= Date.parse(p.rightsGrantedAt))
    e.push("photo_rights_expiry_before_grant");
  if (containsContactDetails([p.alt, p.credit].filter(Boolean).join(" ")))
    e.push("photo_contact_details_not_allowed");
  return e;
}
export function validatePhotos(photos: ListingPhoto[]): string[] {
  const e = photos.flatMap(validatePhoto);
  if (photos.length > 20) e.push("too_many_photos_max_20");
  if (photos.filter(p => p.isCover).length > 1) e.push("photo_cover_must_be_unique");
  const hashes = photos.map(p => p.photoHash?.toLowerCase()).filter(Boolean);
  if (new Set(hashes).size !== hashes.length) e.push("photo_duplicate_hash_in_listing");
  return [...new Set(e)];
}
/** Display gate: approved + valid rights record. Pending/rejected or
 *  unlicensed photos never render; card falls back to labelled suburb art. */
/** Complete permission record required for display. Licensed stock needs
 *  only its licence reference; every other basis needs approver, scope,
 *  grant date and rights-holder-supplied file/URL. */
export function hasCompleteRightsRecord(p: ListingPhoto): boolean {
  if (p.rightsBasis === "licensed_stock_illustrative") return Boolean(p.licenceRef?.trim());
  return Boolean(p.rightsApprover?.trim() && p.rightsScope?.trim() &&
    p.rightsGrantedAt && !Number.isNaN(Date.parse(p.rightsGrantedAt)) &&
    p.suppliedByRightsHolder === true);
}
export function canDisplayPhoto(p: ListingPhoto, ctx: PhotoDisplayContext = {}): boolean {
  if (!ctx.featureEnabled || !ctx.listingEnabled) return false;
  if (p.operatorId && !ctx.operatorEnabled) return false;
  if (p.moderationStatus !== "approved" || p.revokedAt) return false;
  const now = Date.parse(ctx.now ?? new Date().toISOString());
  if (p.rightsExpiresAt && Date.parse(p.rightsExpiresAt) <= now) return false;
  return validatePhoto(p).length === 0 && hasCompleteRightsRecord(p);
}
/** Gallery order: cover first, then sortOrder, stable. Approved only. */
export function orderedPhotos(photos: ListingPhoto[] = [],
    ctx: PhotoDisplayContext = {}): ListingPhoto[] {
  return photos.filter(p => canDisplayPhoto(p, ctx))
    .map((p, i) => ({ p, i }))
    .sort((a, b) => Number(b.p.isCover ?? false) - Number(a.p.isCover ?? false)
      || a.p.sortOrder - b.p.sortOrder || a.i - b.i)
    .map(x => x.p);
}
/** Normalise an import batch: assign order, first valid photo is cover when
 *  none marked, drop exact-hash duplicates (reported, not silently kept). */
export function normalisePhotoImport(photos: ListingPhoto[]):
  { photos: ListingPhoto[]; duplicates: ListingPhoto[]; errors: string[] } {
  const seen = new Set<string>(); const kept: ListingPhoto[] = []; const duplicates: ListingPhoto[] = [];
  for (const p of photos) {
    const h = p.photoHash?.toLowerCase();
    if (h && seen.has(h)) { duplicates.push(p); continue; }
    if (h) seen.add(h);
    kept.push({ ...p, sortOrder: kept.length });
  }
  if (kept.length && !kept.some(p => p.isCover)) kept[0] = { ...kept[0]!, isCover: true };
  return { photos: kept, duplicates, errors: validatePhotos(kept) };
}

/** Moderation / takedown transitions. Every change returns an audit event
 *  the caller must persist. Approval is blocked without a complete rights
 *  record; revoke (takedown) takes effect immediately in canDisplayPhoto. */
export function transitionPhoto(p: ListingPhoto,
    action: PhotoAuditEvent["action"], actor: string,
    opts: { at?: string; reason?: string; listingId?: string } = {}):
    { photo: ListingPhoto; event: PhotoAuditEvent; errors: string[] } {
  const at = opts.at ?? new Date().toISOString();
  const errors: string[] = [];
  let photo = { ...p };
  if (!actor?.trim()) errors.push("photo_audit_actor_required");
  if (action === "approved") {
    if (p.moderationStatus !== "pending") errors.push("photo_not_pending_moderation");
    if (p.revokedAt) errors.push("photo_revoked_cannot_approve");
    errors.push(...validatePhoto(p));
    if (!hasCompleteRightsRecord(p)) errors.push("photo_rights_record_incomplete");
    if (!errors.length) photo = { ...p, moderationStatus: "approved" };
  } else if (action === "rejected") {
    if (p.moderationStatus !== "pending") errors.push("photo_not_pending_moderation");
    if (!errors.length) photo = { ...p, moderationStatus: "rejected" };
  } else if (action === "revoked") {
    if (!opts.reason?.trim()) errors.push("photo_revoke_reason_required");
    if (!errors.length) photo = { ...p, revokedAt: at, revokeReason: opts.reason };
  } else if (action === "reinstated") {
    if (!p.revokedAt) errors.push("photo_not_revoked");
    if (!hasCompleteRightsRecord(p)) errors.push("photo_rights_record_incomplete");
    if (!errors.length) photo = { ...p, revokedAt: undefined, revokeReason: undefined,
      moderationStatus: "pending" };
  }
  return { photo, errors: [...new Set(errors)], event: {
    photoId: p.id, listingId: opts.listingId, operatorId: p.operatorId,
    action, actor, at, reason: opts.reason, rightsBasis: p.rightsBasis,
    rightsApprover: p.rightsApprover, rightsScope: p.rightsScope } };
}

/** Bulk import ONLY inside a documented approval scope. The batch must be
 *  supplied/authorised by the rights holder (their feed, file list or
 *  upload) — this never fetches, scrapes or copies portal/Facebook photos.
 *  Every item must target a listing inside the approved scope; anything
 *  outside scope is rejected, not imported. Imports land pending. */
export interface ApprovedPhotoBatch {
  operatorId: string;
  rightsBasis: PhotoRightsBasis;
  rightsApprover: string;
  rightsScope: string;
  rightsGrantedAt: string;
  rightsExpiresAt?: string;
  licenceRef?: string;
  /** Listing ids the approval covers. Empty = nothing is in scope. */
  approvedListingIds: string[];
  /** Attestation the files/URLs were supplied by the rights holder. */
  suppliedByRightsHolder: true;
  items: { listingId: string; storageKey: string; alt: string;
    photoHash?: string; credit?: string; isCover?: boolean }[];
}
export function bulkImportApprovedPhotos(batch: ApprovedPhotoBatch,
    existingHashes: string[] = [], actor = "importer", at?: string):
    { imported: { listingId: string; photo: ListingPhoto }[];
      rejected: { listingId: string; storageKey: string; errors: string[] }[];
      events: PhotoAuditEvent[] } {
  const imported: { listingId: string; photo: ListingPhoto }[] = [];
  const rejected: { listingId: string; storageKey: string; errors: string[] }[] = [];
  const events: PhotoAuditEvent[] = [];
  const scope = new Set(batch.approvedListingIds);
  const seen = new Set(existingHashes.map(h => h.toLowerCase()));
  const perListing = new Map<string, number>();
  for (const item of batch.items) {
    const errors: string[] = [];
    if (!scope.has(item.listingId)) errors.push("photo_listing_outside_approved_scope");
    if (batch.suppliedByRightsHolder !== true) errors.push("photo_not_supplied_by_rights_holder");
    const h = item.photoHash?.toLowerCase();
    if (h && seen.has(h)) errors.push("photo_duplicate_hash");
    const n = perListing.get(item.listingId) ?? 0;
    const photo: ListingPhoto = {
      storageKey: item.storageKey, alt: item.alt, credit: item.credit,
      rightsBasis: batch.rightsBasis, licenceRef: batch.licenceRef,
      attested: batch.rightsBasis === "direct_poster_upload" ||
        batch.rightsBasis === "consented_relay_attestation" ? true : undefined,
      rightsApprover: batch.rightsApprover, rightsScope: batch.rightsScope,
      rightsGrantedAt: batch.rightsGrantedAt, rightsExpiresAt: batch.rightsExpiresAt,
      suppliedByRightsHolder: true, operatorId: batch.operatorId,
      moderationStatus: "pending", photoHash: item.photoHash,
      sortOrder: n, isCover: item.isCover ?? n === 0 };
    errors.push(...validatePhoto(photo));
    if (!hasCompleteRightsRecord(photo)) errors.push("photo_rights_record_incomplete");
    if (errors.length) { rejected.push({ listingId: item.listingId,
      storageKey: item.storageKey, errors: [...new Set(errors)] }); continue; }
    if (h) seen.add(h);
    perListing.set(item.listingId, n + 1);
    imported.push({ listingId: item.listingId, photo });
    events.push({ listingId: item.listingId, operatorId: batch.operatorId,
      action: "imported_pending", actor, at: at ?? new Date().toISOString(),
      rightsBasis: batch.rightsBasis, rightsApprover: batch.rightsApprover,
      rightsScope: batch.rightsScope });
  }
  return { imported, rejected, events };
}

/** Map-pin privacy: exact pin only with a publicly listed exact address
 *  plus coordinates from lawful open data / manual / partner feed. Street
 *  precision needs a listed street; suburb is the default. Coordinates
 *  without a listed address are rejected so an exact home can never be
 *  inferred and pinned. */
export function validateAddressPin(l: Pick<ListingInput,
  "listedAddress"|"addressPrecision"|"latitude"|"longitude"|"geocodeSource">): string[] {
  const e: string[] = [];
  const precision = l.addressPrecision ?? "suburb";
  if (!["exact","street","suburb"].includes(precision)) e.push("address_precision_invalid");
  const hasCoords = l.latitude !== undefined || l.longitude !== undefined;
  if (hasCoords && (l.latitude === undefined || l.longitude === undefined ||
      !(l.latitude >= -90 && l.latitude <= 90) || !(l.longitude >= -180 && l.longitude <= 180)))
    e.push("address_coordinates_invalid");
  if (precision === "exact") {
    if (!l.listedAddress?.trim() || !/^\d/.test(l.listedAddress.trim()))
      e.push("exact_pin_requires_listed_street_address");
    if (!hasCoords) e.push("exact_pin_requires_coordinates");
    if (!l.geocodeSource?.trim()) e.push("exact_pin_requires_geocode_source");
  }
  if (precision === "street" && !l.listedAddress?.trim())
    e.push("street_pin_requires_listed_street");
  if (precision === "suburb" && hasCoords)
    e.push("suburb_precision_must_not_carry_coordinates");
  if ((l.listedAddress?.length ?? 0) > 160) e.push("listed_address_too_long");
  if (l.listedAddress && containsContactDetails(l.listedAddress))
    e.push("listed_address_contact_details_not_allowed");
  return e;
}
export function pinPrecision(l: Pick<ListingInput,
  "listedAddress"|"addressPrecision"|"latitude"|"longitude">): "exact"|"street"|"suburb" {
  if (l.addressPrecision === "exact" && l.listedAddress && l.latitude !== undefined)
    return "exact";
  if (l.addressPrecision === "street" && l.listedAddress) return "street";
  return "suburb";
}


// ---------------------------------------------------------------------------
// Monetisation readiness (built, not launched). Every function is pure and
// defaults are off at the env/API layer. Ads are ordinary cards inserted at
// every eighth position; they never pop up, bypass filters, buy trust, hide
// warnings, or extend expiry.
// ---------------------------------------------------------------------------
export const AD_SLOT_INTERVAL = 8;
export const PROMOTED_WEEKLY_FEE_CENTS = 999;
export interface AdBid {
  id: string; listingId: string; advertiserId: string;
  /** Auto-bid ceiling in cents per 7-day slot. */
  maxBidCents: number; dailyCapCents: number; totalCapCents: number;
  spentCents: number; status: "draft"|"active"|"paused"|"exhausted"|"rejected";
  city?: string; types?: ListingType[]; maxTrueCost?: number;
}
export interface AdAuctionResult { winner?: AdBid; clearingPriceCents: number; eligible: AdBid[]; }
export function adBidEligible(bid: AdBid, listing: ListingRecord, filters: {city?:string;type?:ListingType|"any";maxTrueCost?:number} = {}): boolean {
  if (bid.status !== "active" || bid.listingId !== listing.id) return false;
  if (listing.status !== "published" || listing.illustrative || listing.observationKind === "public_source") return false;
  if (listing.riskFlags.length > 0 || isExpired(listing.lastConfirmedAt, listing.type)) return false;
  if (!canPublish(listing.rightsStatus)) return false;
  if (bid.maxBidCents < 100 || bid.dailyCapCents < bid.maxBidCents || bid.totalCapCents < bid.maxBidCents) return false;
  if (bid.spentCents + bid.maxBidCents > bid.totalCapCents) return false;
  if (filters.city && listing.city && filters.city !== listing.city) return false;
  if (filters.type && filters.type !== "any" && filters.type !== listing.type) return false;
  if (filters.maxTrueCost && trueWeeklyCost(listing) > filters.maxTrueCost) return false;
  if (bid.city && listing.city && bid.city !== listing.city) return false;
  if (bid.types?.length && !bid.types.includes(listing.type)) return false;
  return true;
}
/** Second-price auto-bid auction: winner pays one cent above runner-up,
 *  never above its ceiling/caps. Ties break by earliest id for determinism. */
export function runAdAuction(bids: AdBid[], listings: ListingRecord[], filters: {city?:string;type?:ListingType|"any";maxTrueCost?:number} = {}): AdAuctionResult {
  const byId = new Map(listings.map(l=>[l.id,l]));
  const eligible = bids.filter(b=>{const l=byId.get(b.listingId); return l ? adBidEligible(b,l,filters) : false;})
    .sort((a,b)=>b.maxBidCents-a.maxBidCents || a.id.localeCompare(b.id));
  const winner = eligible[0];
  if (!winner) return { clearingPriceCents:0, eligible };
  const runner = eligible[1]?.maxBidCents ?? 99;
  return { winner, eligible, clearingPriceCents: Math.min(winner.maxBidCents, runner + 1) };
}
export type SearchSlot<T> = { kind:"organic"; item:T } | { kind:"ad"; item:T; slot:number };
/** Insert an ad card as every 8th card without removing organic results. */
export function insertAdSlots<T>(organic: T[], ads: T[], interval = AD_SLOT_INTERVAL): SearchSlot<T>[] {
  if (interval < 2 || !ads.length) return organic.map(item=>({kind:"organic",item}));
  const out: SearchSlot<T>[]=[]; let adIndex=0;
  for (const item of organic) {
    if ((out.length + 1) % interval === 0) {
      out.push({kind:"ad", item:ads[adIndex++ % ads.length]!, slot:out.length+1});
    }
    out.push({kind:"organic",item});
  }
  return out;
}
export interface PromotionQuote { weeks:number; weeklyFeeCents:number; totalCents:number; startsAfterModeration:true; autoRenews:false; }
export function promotedListingQuote(weeks = 1): PromotionQuote {
  const w = Math.max(1, Math.min(12, Math.floor(weeks || 1)));
  return { weeks:w, weeklyFeeCents:PROMOTED_WEEKLY_FEE_CENTS, totalCents:w*PROMOTED_WEEKLY_FEE_CENTS,
    startsAfterModeration:true, autoRenews:false };
}
export function validateAdBid(b: Partial<AdBid>): string[] {
  const e:string[]=[];
  if (!b.listingId) e.push("listing_required");
  if (!b.advertiserId) e.push("advertiser_required");
  if (!b.maxBidCents || b.maxBidCents < 100 || b.maxBidCents > 20000) e.push("bid_out_of_range");
  if (!b.dailyCapCents || b.dailyCapCents < (b.maxBidCents ?? 0)) e.push("daily_cap_below_bid");
  if (!b.totalCapCents || b.totalCapCents < (b.maxBidCents ?? 0) || b.totalCapCents > 100000) e.push("total_cap_invalid");
  return e;
}

// ---------------------------------------------------------------------------
// Build-all pass (2026-12-28): alerts, shortlist sharing, trust checks.
// Pure logic only — hosted accounts/email/storage stay off until Eb approves
// accounts/spend; the public demo uses these locally in the browser.
// ---------------------------------------------------------------------------
export interface AlertCriteria {
  city?: string; suburb?: string; type?: ListingType | "any";
  maxTrueCost?: number; billsIncludedOnly?: boolean;
}
export function validateAlert(c: AlertCriteria): string[] {
  const e: string[] = [];
  if (c.maxTrueCost !== undefined && !(c.maxTrueCost >= 50 && c.maxTrueCost <= 3000))
    e.push("alert_max_true_cost_out_of_range");
  if (c.suburb !== undefined && c.suburb.trim().length > 60) e.push("alert_suburb_too_long");
  if (c.type && c.type !== "any" && !LISTING_TYPES.includes(c.type)) e.push("alert_type_invalid");
  return e;
}
export function alertMatches(
  l: Pick<ListingRecord, "city"|"suburb"|"type"|"rentPerWeek"|"billsIncluded"|"estimatedBillsPerWeek">,
  c: AlertCriteria,
): boolean {
  if (c.city && (l.city ?? "Melbourne") !== c.city) return false;
  if (c.suburb && l.suburb.toLowerCase() !== c.suburb.trim().toLowerCase()) return false;
  if (c.type && c.type !== "any" && l.type !== c.type) return false;
  if (c.billsIncludedOnly && !l.billsIncluded) return false;
  if (c.maxTrueCost !== undefined && trueWeeklyCost(l) > c.maxTrueCost) return false;
  return true;
}
/** Shareable shortlist link payload: ids only, never notes or contact details. */
export function encodeShortlistShare(ids: string[]): string {
  const clean = [...new Set(ids.filter(id => /^[A-Za-z0-9_-]{1,80}$/.test(id)))].slice(0, 50);
  return clean.join(",");
}
export function decodeShortlistShare(param: string | null | undefined): string[] {
  if (!param) return [];
  return [...new Set(param.split(",").map(s => s.trim())
    .filter(id => /^[A-Za-z0-9_-]{1,80}$/.test(id)))].slice(0, 50);
}
export interface ScamCheckInput {
  payBeforeInspection?: boolean; refusesInspection?: boolean;
  pressureToDecideNow?: boolean; offPlatformPayment?: boolean;
  consentUnsure?: boolean; bondWeeks?: number;
  /** e.g. -40 means 40% below the suburb median for similar places. */
  priceVsMedianPct?: number; contactDetailsInText?: boolean;
}
export interface ScamCheck { score: number; level: "low"|"caution"|"high";
  reasons: string[]; actions: string[] }
/** Warning aid, never a safety guarantee: Roost does not verify listings. */
export function scamCheck(i: ScamCheckInput): ScamCheck {
  const reasons: string[] = []; let score = 0;
  const add = (points: number, reason: string) => { score += points; reasons.push(reason); };
  if (i.payBeforeInspection) add(40, "Asked to pay bond/rent before inspecting");
  if (i.refusesInspection) add(30, "Inspection refused or endlessly delayed");
  if (i.offPlatformPayment) add(25, "Payment pushed to gift cards, crypto or an untraceable transfer");
  if (i.pressureToDecideNow) add(15, "Pressure to decide/pay immediately");
  if (i.priceVsMedianPct !== undefined && i.priceVsMedianPct <= -30)
    add(20, "Price far below similar places nearby");
  if (i.bondWeeks !== undefined && i.bondWeeks > 4)
    add(15, "Bond above four weeks' rent — check your state/territory cap");
  if (i.consentUnsure) add(10, "Sublet/lease-transfer consent unsure or not asked");
  if (i.contactDetailsInText) add(5, "Contact details pushed into the listing text");
  const level = score >= 40 ? "high" : score >= 15 ? "caution" : "low";
  return { score, level, reasons, actions: [
    "Inspect in person (or live video with the address shown) before paying anyone.",
    "Verify the poster's identity and right to rent; for a transfer, get landlord/agent consent in writing.",
    "Pay bond only through your state/territory bond authority process, never to a personal account on request.",
    "Roost never takes payments, bond or rent. Report the listing if anything above applies.",
  ] };
}
export const BOND_LEASE_CHECKLIST: { key: string; label: string; detail: string }[] = [
  { key: "inspect", label: "Inspected the place", detail: "In person, or live video showing the address and rooms." },
  { key: "identity", label: "Verified poster identity + right to rent", detail: "Name matches the lease/ownership or agency authority." },
  { key: "consent", label: "Sublet/transfer consent in writing", detail: "Landlord/agent consent where the lease requires it." },
  { key: "bond_amount", label: "Bond amount checked against the cap", detail: "Compare with weeks of rent and your state/territory rules." },
  { key: "bond_lodged", label: "Bond lodgement process confirmed", detail: "Receipt and lodgement with the bond authority, in your name." },
  { key: "lease", label: "Written agreement read before signing", detail: "Rent, bills, term, notice, house rules and who is on the lease." },
  { key: "condition", label: "Condition photos + report", detail: "Dated photos of every room and any existing damage." },
  { key: "keys", label: "Keys, access and move-in cash itemised", detail: "Bond + rent in advance only, each amount receipted." },
];
