import { photoImportEnabled } from "./env";
/**
 * Phase 1 store: business logic over a repository adapter
 * (lib/repository.ts). Dev persistence is a labelled JSON file; production
 * Postgres is a stub that throws not-configured until Eb approves hosting.
 * Never use the dev file store for real users: no auth, no encryption,
 * single process.
 */
import { createHash, randomUUID } from "node:crypto";
import {
  assertCanPublish, expiresAtFor, findDuplicate, isExpired, rateLimitAllows,
  reconfirmTokenUsable, riskFlags, scrubContactDetails, searchListings,
  orderedPhotos, validateEnquiry, validateListing, validateWanted, wantedDemand, wantedMatches,
  type WantedDemand, type WantedDemandCriteria, promotedListingQuote, runAdAuction, validateAdBid, type AdBid,
  type ListingInput, type ListingRecord, type SearchFilters, type WantedPost,
  alertMatches, validateAlert, type AlertCriteria,
} from "@roost/core";
import { estimateForSuburb } from "@roost/geo";
import { moderationAccess } from "./auth";
import {
  selectRepository, type AuditEntry, type DbShape, type Enquiry,
  type RoostRepository, type Report, type WantedReply, type Promotion,
  type AlertSubscription, type EmailOutboxItem, type RelayMessage, type RelayThread,
} from "./repository";

export { FileRepository, JsonFileRepository, MemoryRepository, PostgresRepository } from "./repository";
export type { AuditEntry, DbShape, Enquiry, RoostRepository, Report, Repository, WantedReply, Promotion,
  AlertSubscription, EmailOutboxItem, RelayThread, RelayMessage, PaymentEventRecord, AnalyticsEventRecord } from "./repository";

let repo: RoostRepository = selectRepository();
/**
 * Moderation and rights-holder confirmation have no auth provider yet, so
 * they are OFF unless explicitly enabled for a local dev loop, and always
 * off in production mode. A public deploy must never expose them
 * unauthenticated. (lib/auth.ts moderationAccess is the single gate.)
 */
export function devModerationAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return moderationAccess(env).allowed;
}
export function setRepository(r: RoostRepository): void { repo = r; }

function applyPtEstimate(listing: ListingRecord): void {
  const pt = estimateForSuburb(listing.suburb, listing.campusSlug ?? "monash-clayton");
  listing.ptMinutes = pt.minutes;
  listing.ptMode = pt.mode;
  listing.distanceKm = pt.distanceKm;
  listing.ptBasis = pt.basis;
  listing.ptWalkMinutes = pt.walkMinutes;
  listing.ptWaitMinutes = pt.waitMinutes;
  listing.ptRideMinutes = pt.rideMinutes;
  listing.nearestPtDistanceKm = pt.nearestPtDistanceKm;
  listing.nearestPtStop = pt.nearestStop;
}
function audit(
  db: DbShape, actor: string, event: string,
  target?: { type: "listing" | "wanted"; id: string }, detail?: string,
) {
  db.audit.push({
    id: randomUUID(), at: new Date().toISOString(), actor, event,
    listingId: target?.type === "listing" ? target.id : undefined,
    targetType: target?.type, targetId: target?.id,
    detail: detail ? scrubContactDetails(detail).text : undefined,
  });
}
export function checkRate(db: DbShape, key: string, limit = 10, windowMs = 3_600_000): boolean {
  const now = Date.now();
  const stamps = (db.rate[key] ?? []).filter(t => now - t < windowMs);
  if (!rateLimitAllows(stamps, now, limit, windowMs)) { db.rate[key] = stamps; return false; }
  db.rate[key] = [...stamps, now];
  return true;
}

export interface SubmitResult { ok: boolean; errors: string[]; listing?: ListingRecord; reconfirmToken?: string; }
function stripSourceFields<T extends ListingInput>(input: T): T {
  const clean = { ...input } as ListingInput & Record<string, unknown>;
  delete clean.sourceName; delete clean.sourceCheckedAt; delete clean.confidence;
  delete clean.observationKind; delete clean.illustrative;
  delete clean.campusSlugs; delete clean.billsUnknown; delete clean.billsEstimateStated;
  delete clean.observationNotes;
  return clean as T;
}
/** Imported photos always enter photo moderation pending, whatever the
 *  client claims; approval happens with listing moderation. */
function forcePhotosPending<T extends ListingInput>(input: T): T {
  if (!input.photos?.length) return input;
  return { ...input, photos: input.photos.map((p, i) =>
    ({ ...p, moderationStatus: "pending" as const, sortOrder: p.sortOrder ?? i })) };
}
export function submitListing(rawInput: ListingInput, posterContact: string, rateKey = "anon"): SubmitResult {
  const input = forcePhotosPending(stripSourceFields(rawInput));
  const db = repo.load();
  if (!checkRate(db, `submit:${rateKey}`)) { repo.save(db); return { ok: false, errors: ["rate_limited_try_later"] }; }
  const errors = validateListing(input);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(posterContact.trim()))
    errors.push("poster_contact_email_required_for_relay");
  if (errors.length) { repo.save(db); return { ok: false, errors }; }
  const now = new Date().toISOString();
  const dup = findDuplicate(input, db.listings);
  const flags = riskFlags({ ...input, duplicatePhoto: Boolean(dup && (input.photoNames ?? []).length) });
  if (dup) flags.push("possible_duplicate");
  const listing: ListingRecord = {
    ...input, id: randomUUID(), status: "pending_moderation", createdAt: now,
    lastConfirmedAt: now, expiresAt: expiresAtFor(input.type, now), riskFlags: flags,
    duplicateOf: dup?.id, reportCount: 0,
    illustrative: false, // never trust a client-supplied seed flag
  };
  applyPtEstimate(listing);
  db.listings.push(listing);
  db.posterContacts[listing.id] = posterContact.trim(); // server-side only; never returned publicly
  const token = randomUUID();
  db.tokens.push({ listingId: listing.id, tokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString() });
  audit(db, "poster", "listing_submitted", { type: "listing", id: listing.id }, flags.join(",") || undefined);
  repo.save(db);
  return { ok: true, errors: [], listing, reconfirmToken: token };
}

/** Consented relay / private capture. Always private_capture; publish is impossible here. */
export function saveCapture(rawInput: ListingInput, attestedOwnText: boolean, rateKey = "anon"): SubmitResult {
  const input = forcePhotosPending(stripSourceFields(rawInput));
  if (!attestedOwnText) return { ok: false, errors: ["rights_attestation_required"] };
  const db = repo.load();
  if (!checkRate(db, `capture:${rateKey}`)) { repo.save(db); return { ok: false, errors: ["rate_limited_try_later"] }; }
  const errors = validateListing({ ...input, rightsStatus: "private_capture" });
  if (errors.length) { repo.save(db); return { ok: false, errors }; }
  const now = new Date().toISOString();
  const listing: ListingRecord = { ...input, rightsStatus: "private_capture", id: randomUUID(),
    status: "private", createdAt: now, lastConfirmedAt: now, expiresAt: expiresAtFor(input.type, now),
    riskFlags: [], illustrative: false, reportCount: 0 };
  db.listings.push(listing);
  audit(db, "student", "private_capture_saved", { type: "listing", id: listing.id });
  repo.save(db);
  return { ok: true, errors: [], listing };
}
/** Only the rights holder confirming turns a capture into a submittable listing. */
export function confirmRightsHolder(listingId: string, declared: boolean): SubmitResult {
  const db = repo.load();
  const l = db.listings.find(x => x.id === listingId);
  if (!l) return { ok: false, errors: ["not_found"] };
  if (!declared) return { ok: false, errors: ["right_to_list_declaration_required"] };
  // Only a private capture can be confirmed. Without this guard anyone who
  // knows a public listing id could demote/resurrect it via confirm_rights.
  if (l.status !== "private" || l.rightsStatus !== "private_capture")
    return { ok: false, errors: ["not_a_private_capture"] };
  const errors = validateListing({ ...l, rightsStatus: "rights_holder_supplied", rightToListDeclared: true });
  if (errors.length) return { ok: false, errors };
  l.riskFlags = riskFlags(l);
  applyPtEstimate(l);
  l.rightsStatus = "rights_holder_supplied"; l.rightToListDeclared = true; l.status = "pending_moderation";
  delete l.sourceName; delete l.sourceCheckedAt; delete l.confidence; delete l.observationKind;
  audit(db, "rights_holder", "capture_confirmed_for_moderation", { type: "listing", id: l.id });
  repo.save(db);
  return { ok: true, errors: [], listing: l };
}

export type ModerationAction = "approve" | "reject" | "request_changes" | "remove";
export function moderate(listingId: string, action: ModerationAction, actor = "moderator-dev", reason?: string): SubmitResult {
  const db = repo.load();
  const l = db.listings.find(x => x.id === listingId);
  if (!l) return { ok: false, errors: ["not_found"] };
  if (action === "approve") {
    if (l.status !== "pending_moderation" && l.status !== "changes_requested")
      return { ok: false, errors: ["not_in_moderation_queue"] };
    try { assertCanPublish(l.rightsStatus); } catch (e) { return { ok: false, errors: [(e as Error).message] }; }
    const errors = validateListing(l);
    if (errors.length) return { ok: false, errors };
    if (l.photos?.length) l.photos = l.photos.map(p =>
      ({ ...p, moderationStatus: "approved" as const }));
    l.status = "published"; l.reportCount = 0; l.lastConfirmedAt = new Date().toISOString();
    l.expiresAt = expiresAtFor(l.type, l.lastConfirmedAt);
  } else if (action === "reject" || action === "request_changes") {
    if (l.status !== "pending_moderation" && l.status !== "changes_requested")
      return { ok: false, errors: ["not_in_moderation_queue"] };
    if (action === "reject" && l.photos?.length) l.photos = l.photos.map(p =>
      ({ ...p, moderationStatus: "rejected" as const }));
    l.status = action === "reject" ? "rejected" : "changes_requested";
  } else if (action === "remove") l.status = "removed";
  else return { ok: false, errors: ["action_invalid"] };
  audit(db, actor, `moderation_${action}`, { type: "listing", id: l.id }, reason);
  repo.save(db);
  return { ok: true, errors: [], listing: l };
}

export interface WantedResult { ok: boolean; errors: string[]; wanted?: WantedPost; }
export function moderateWanted(
  wantedId: string, action: ModerationAction, actor = "moderator-dev", reason?: string,
): WantedResult {
  const db = repo.load();
  const w = db.wanted.find(x => x.id === wantedId);
  if (!w) return { ok: false, errors: ["not_found"] };
  if (action === "approve") {
    if (w.status !== "pending_moderation" && w.status !== "changes_requested")
      return { ok: false, errors: ["not_in_moderation_queue"] };
    const errors = validateWanted(w);
    if (errors.length) return { ok: false, errors };
    // Scrub on the way out as defence-in-depth (submission already rejects).
    if (w.notes) w.notes = scrubContactDetails(w.notes).text;
    if (w.householdPref) w.householdPref = scrubContactDetails(w.householdPref).text;
    w.status = "published"; w.reportCount = 0;
    w.expiresAt = new Date(Date.now() + 14 * 86_400_000).toISOString();
  } else if (action === "reject" || action === "request_changes") {
    if (w.status !== "pending_moderation" && w.status !== "changes_requested")
      return { ok: false, errors: ["not_in_moderation_queue"] };
    w.status = action === "reject" ? "rejected" : "changes_requested";
  } else if (action === "remove") w.status = "removed";
  else return { ok: false, errors: ["action_invalid"] };
  audit(db, actor, `wanted_moderation_${action}`, { type: "wanted", id: w.id }, reason);
  repo.save(db);
  return { ok: true, errors: [], wanted: w };
}

export function moderationQueue(): {
  pending: ListingRecord[]; wantedPending: WantedPost[];
  photoQueue: { listingId: string; title: string; suburb: string;
    photos: NonNullable<ListingRecord["photos"]> }[];
  audit: AuditEntry[]; reports: Report[];
} {
  const db = repo.load();
  return {
    pending: db.listings.filter(l => l.status === "pending_moderation" || l.status === "changes_requested"),
    photoQueue: db.listings
      .filter(l => l.photos?.some(p => p.moderationStatus === "pending"))
      .map(l => ({ listingId: l.id, title: l.title, suburb: l.suburb,
        photos: (l.photos ?? []).filter(p => p.moderationStatus === "pending") })),
    wantedPending: db.wanted.filter(w => w.status === "pending_moderation" || w.status === "changes_requested"),
    audit: [...db.audit].reverse().slice(0, 100),
    reports: db.reports,
  };
}
export function publicSearch(filters: SearchFilters, illustrative: ListingRecord[] = []): ListingRecord[] {
  const db = repo.load();
  const all = (filters.includeIllustrative || filters.includeStagingObservations) ? [...db.listings, ...illustrative] : db.listings;
  // Allowlist the public payload: no poster contact (stored separately),
  // duplicate/report internals, photo names or rights bookkeeping.
  return searchListings(all, filters).map(l => ({
    id: l.id, title: l.title, suburb: l.suburb, city: l.city, campusSlug: l.campusSlug,
    campusSlugs: l.campusSlugs, minStay: l.minStay, billsUnknown: l.billsUnknown,
    billsEstimateStated: l.billsEstimateStated, observationNotes: l.observationNotes, type: l.type,
    rentPerWeek: l.rentPerWeek, billsIncluded: l.billsIncluded,
    estimatedBillsPerWeek: l.estimatedBillsPerWeek, bond: l.bond,
    availableFrom: l.availableFrom, leaseWeeks: l.leaseWeeks, bedrooms: l.bedrooms,
    bathrooms: l.bathrooms, housemates: l.housemates, householdCount: l.householdCount,
    ageRange: l.ageRange, genderSplit: l.genderSplit, furnished: l.furnished,
    ensuite: l.ensuite, description: l.description, consentStatus: l.consentStatus,
    sourceUrl: l.sourceUrl, lastConfirmedAt: l.lastConfirmedAt, status: l.status,
    createdAt: l.createdAt, expiresAt: l.expiresAt, riskFlags: l.riskFlags,
    illustrative: l.illustrative, sourceName: l.sourceName,
    sourceCheckedAt: l.sourceCheckedAt, confidence: l.confidence,
    observationKind: l.observationKind, ptMinutes: l.ptMinutes, ptMode: l.ptMode,
    distanceKm: l.distanceKm, ptBasis: l.ptBasis,
    ptWalkMinutes: l.ptWalkMinutes, ptWaitMinutes: l.ptWaitMinutes, ptRideMinutes: l.ptRideMinutes,
    nearestPtDistanceKm: l.nearestPtDistanceKm, nearestPtStop: l.nearestPtStop,
    photoDisplayEnabled: photoImportEnabled() && l.photoImportEnabled === true &&
      l.operatorPhotoImportEnabled === true,
    photos: orderedPhotos(l.photos ?? [], {
      featureEnabled: photoImportEnabled(),
      listingEnabled: l.photoImportEnabled === true,
      operatorEnabled: l.operatorPhotoImportEnabled === true }),
    listedAddress: l.listedAddress, addressPrecision: l.addressPrecision,
    latitude: l.latitude, longitude: l.longitude, geocodeSource: l.geocodeSource,
  } as ListingRecord));
}

function reportTarget(
  targetType: "listing" | "wanted", targetId: string, reason: string, rateKey: string,
): { ok: boolean; errors: string[] } {
  const db = repo.load();
  if (!checkRate(db, `report:${rateKey}`)) { repo.save(db); return { ok: false, errors: ["rate_limited_try_later"] }; }
  const target = targetType === "listing"
    ? db.listings.find(x => x.id === targetId)
    : db.wanted.find(x => x.id === targetId);
  if (!target || target.status !== "published") { repo.save(db); return { ok: false, errors: ["not_found"] }; }
  const cleanReason = scrubContactDetails(reason.slice(0, 500)).text;
  db.reports.push({
    id: randomUUID(), targetType, targetId,
    listingId: targetType === "listing" ? targetId : undefined,
    reason: cleanReason, at: new Date().toISOString(),
  });
  target.reportCount = (target.reportCount ?? 0) + 1;
  if (target.reportCount >= 3 && target.status === "published")
    target.status = "pending_moderation"; // demote pending human review
  audit(db, "student", `${targetType}_reported`, { type: targetType, id: targetId }, cleanReason.slice(0, 200));
  repo.save(db);
  return { ok: true, errors: [] };
}
export function reportListing(listingId: string, reason: string, rateKey = "anon"): { ok: boolean; errors: string[] } {
  return reportTarget("listing", listingId, reason, rateKey);
}
export function reportWanted(wantedId: string, reason: string, rateKey = "anon"): { ok: boolean; errors: string[] } {
  return reportTarget("wanted", wantedId, reason, rateKey);
}

export function reconfirm(listingId: string, token: string): SubmitResult {
  const db = repo.load();
  const hash = createHash("sha256").update(token).digest("hex");
  const rec = db.tokens.find(t => t.listingId === listingId && t.tokenHash === hash);
  const l = db.listings.find(x => x.id === listingId);
  if (!rec || !l || !reconfirmTokenUsable(rec) ||
      !["published", "expired", "pending_moderation", "changes_requested"].includes(l.status))
    return { ok: false, errors: ["token_invalid_or_expired"] };
  rec.usedAt = new Date().toISOString();
  l.lastConfirmedAt = new Date().toISOString();
  l.expiresAt = expiresAtFor(l.type, l.lastConfirmedAt);
  if (l.status === "expired") l.status = "published";
  const next = randomUUID();
  db.tokens.push({ listingId, tokenHash: createHash("sha256").update(next).digest("hex"),
    expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString() });
  audit(db, "poster", "listing_reconfirmed", { type: "listing", id: listingId });
  repo.save(db);
  return { ok: true, errors: [], listing: l, reconfirmToken: next };
}
export function expireStale(now = new Date()): number {
  const db = repo.load(); let n = 0;
  for (const l of db.listings) if (l.status === "published" && isExpired(l.lastConfirmedAt, l.type, now)) {
    l.status = "expired"; n++; audit(db, "system", "listing_expired", { type: "listing", id: l.id });
  }
  for (const w of db.wanted)
    if ((w.status === "published" || w.status === "pending_moderation") &&
        now.getTime() > new Date(w.expiresAt).getTime()) {
      w.status = "expired"; audit(db, "system", "wanted_expired", { type: "wanted", id: w.id });
    }
  repo.save(db); return n;
}

/**
 * Relay enquiry: stored for the poster, no email sent in dev, no contact
 * details exposed. Contact details in the message body are scrubbed before
 * storage (the reply address is the relay channel). Rate limits: per
 * listing+key (anti-harassment of one poster) and per key overall.
 * NOTE: rate keys are caller-supplied (IP header stub) and spoofable until
 * real auth / trusted proxy headers exist — a stub, labelled as such.
 */
export const ENQUIRY_PER_LISTING_LIMIT = 5;
export const ENQUIRY_PER_KEY_LIMIT = 20;
export function sendEnquiry(
  listingId: string, message: string, replyTo: string, rateKey = "anon",
): { ok: boolean; errors: string[]; scrubbed?: boolean } {
  const db = repo.load();
  if (!checkRate(db, `enquiry:${listingId}:${rateKey}`, ENQUIRY_PER_LISTING_LIMIT) ||
      !checkRate(db, `enquiry:${rateKey}`, ENQUIRY_PER_KEY_LIMIT)) {
    repo.save(db); return { ok: false, errors: ["rate_limited_try_later"] };
  }
  const l = db.listings.find(x => x.id === listingId);
  if (!l || l.status !== "published") { repo.save(db); return { ok: false, errors: ["listing_not_available"] }; }
  const errors = validateEnquiry(message, replyTo);
  if (errors.length) { repo.save(db); return { ok: false, errors }; }
  const { text, scrubbed } = scrubContactDetails(message.slice(0, 2000));
  const enquiry: Enquiry = {
    id: randomUUID(), listingId, message: text, replyToRelay: replyTo.trim(),
    at: new Date().toISOString(), status: "queued_dev_no_email_sent",
    contactDetailsScrubbed: scrubbed,
  };
  db.enquiries.push(enquiry);
  audit(db, "student", "enquiry_relayed_dev", { type: "listing", id: listingId },
    scrubbed ? "contact_details_scrubbed" : undefined);
  repo.save(db);
  return { ok: true, errors: [], scrubbed };
}

/**
 * Wanted posts are held for moderation exactly like listings (hardening:
 * previously published instantly). Contact details are rejected at
 * submission and scrubbed again on approval/display as defence-in-depth.
 */
export function postWanted(
  input: Omit<WantedPost, "id" | "createdAt" | "expiresAt" | "status" | "reportCount">,
  rateKey = "anon",
): WantedResult {
  const errors = validateWanted(input);
  if (errors.length) return { ok: false, errors };
  const db = repo.load();
  if (!checkRate(db, `wanted:${rateKey}`)) { repo.save(db); return { ok: false, errors: ["rate_limited_try_later"] }; }
  const now = new Date();
  const wanted: WantedPost = {
    ...input, id: randomUUID(), createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 14 * 86_400_000).toISOString(),
    status: "pending_moderation", reportCount: 0,
  };
  db.wanted.push(wanted);
  audit(db, "student", "wanted_submitted_for_moderation", { type: "wanted", id: wanted.id });
  repo.save(db);
  return { ok: true, errors: [], wanted };
}
export function listWanted(campusSlug?: string, catalogue: ListingRecord[] = []): (WantedPost & { matchCount: number })[] {
  expireStale();
  const db = repo.load();
  return db.wanted
    .filter(w => w.status === "published" && w.visibility !== "matched_only" && (!campusSlug || w.campusSlug === campusSlug))
    .map(w => ({
      ...w,
      notes: w.notes ? scrubContactDetails(w.notes).text : w.notes,
      householdPref: w.householdPref ? scrubContactDetails(w.householdPref).text : w.householdPref,
      reportCount: undefined,
      matchCount: wantedMatches(w, [...db.listings, ...catalogue]).length,
    }));
}
/** Aggregate-only wanted demand for the post form. Never returns posts. */
export function wantedDemandPreview(criteria: WantedDemandCriteria): WantedDemand {
  expireStale();
  return wantedDemand(repo.load().wanted, criteria);
}
/** Replies stay inside Roost. Contact details are scrubbed, sender identity
 *  is a display name only, and every reply is held for moderation. */
export function replyToWanted(wantedId:string, senderName:string, message:string, rateKey="anon"):
  {ok:boolean;errors:string[];reply?:WantedReply} {
  const db=repo.load();
  if (!checkRate(db,`wanted-reply:${wantedId}:${rateKey}`,5) || !checkRate(db,`wanted-reply:${rateKey}`,20)) {repo.save(db);return{ok:false,errors:["rate_limited_try_later"]};}
  const w=db.wanted.find(x=>x.id===wantedId);
  if (!w || w.status!=="published") {repo.save(db);return{ok:false,errors:["wanted_not_available"]};}
  if (senderName.trim().length<1 || senderName.length>80) return{ok:false,errors:["display_name_required"]};
  if (message.trim().length<10 || message.length>2000) return{ok:false,errors:["message_length_invalid"]};
  const clean=scrubContactDetails(message); const cleanName=scrubContactDetails(senderName.trim()).text;
  const reply:WantedReply={id:randomUUID(),wantedId,senderName:cleanName,message:clean.text,
    at:new Date().toISOString(),status:"pending_moderation",contactDetailsScrubbed:clean.scrubbed};
  db.wantedReplies.push(reply);
  audit(db,"student","wanted_reply_submitted",{type:"wanted",id:wantedId},clean.scrubbed?"contact_details_scrubbed":undefined);
  repo.save(db); return{ok:true,errors:[],reply};
}
export function createPromotionDraft(listingId:string,weeks=1):{ok:boolean;errors:string[];promotion?:Promotion;quote?:ReturnType<typeof promotedListingQuote>} {
  const db=repo.load(); const l=db.listings.find(x=>x.id===listingId);
  if(!l) return{ok:false,errors:["listing_not_found"]};
  const quote=promotedListingQuote(weeks);
  const promotion:Promotion={id:randomUUID(),listingId,weeks:quote.weeks,totalCents:quote.totalCents,status:"draft",createdAt:new Date().toISOString()};
  db.promotions.push(promotion); repo.save(db); return{ok:true,errors:[],promotion,quote};
}
export function createAdBidDraft(input:Omit<AdBid,"id"|"spentCents"|"status">):{ok:boolean;errors:string[];bid?:AdBid} {
  const errors=validateAdBid(input); if(errors.length)return{ok:false,errors};
  const db=repo.load(); const bid:AdBid={...input,id:randomUUID(),spentCents:0,status:"draft"};
  db.adBids.push(bid); repo.save(db); return{ok:true,errors:[],bid};
}
export function selectAdListing(filters:{city?:string;type?:never;maxTrueCost?:number}={}) {
  const db=repo.load(); const result=runAdAuction(db.adBids,db.listings,filters);
  return result.winner ? {listing:db.listings.find(l=>l.id===result.winner!.listingId),clearingPriceCents:result.clearingPriceCents} : null;
}
export function _resetForTests(): void { repo.save({
  listings: [], wanted: [], audit: [], enquiries: [], reports: [], tokens: [],
  posterContacts: {}, rate: {}, wantedReplies: [], adBids: [], promotions: [],
  alertSubscriptions: [], emailOutbox: [], relayThreads: [], relayMessages: [],
  paymentEvents: [], analyticsEvents: [],
}); }

// ---------------------------------------------------------------------------
// Demo-to-functional layer (built, switch-gated): alert subscriptions with
// consent/unsubscribe, email outbox (queued, sent only by an approved
// provider adapter), masked relay threads, wanted-reply moderation,
// payment-event application (idempotent), expiry/reconfirm jobs.
// Public demo routes 403 before reaching any of this.
// ---------------------------------------------------------------------------
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export function subscribeAlert(email: string, criteria: AlertCriteria, consented: boolean, rateKey = "anon"):
  { ok: boolean; errors: string[]; subscription?: AlertSubscription; unsubscribeToken?: string } {
  if (!consented) return { ok: false, errors: ["alert_consent_required"] };
  if (!EMAIL_RE.test(email.trim())) return { ok: false, errors: ["email_invalid"] };
  const errors = validateAlert(criteria); if (errors.length) return { ok: false, errors };
  const db = repo.load();
  if (!checkRate(db, `alert:${rateKey}`, 10)) { repo.save(db); return { ok: false, errors: ["rate_limited_try_later"] }; }
  const token = randomUUID();
  const sub: AlertSubscription = { id: randomUUID(), email: email.trim().toLowerCase(),
    criteria: { ...criteria }, consentedAt: new Date().toISOString(),
    unsubscribeTokenHash: hashToken(token), lastMatchedListingIds: [] };
  db.alertSubscriptions.push(sub);
  audit(db, "student", "alert_subscribed", undefined, criteria.city ?? criteria.suburb);
  repo.save(db);
  return { ok: true, errors: [], subscription: sub, unsubscribeToken: token };
}
export function unsubscribeAlert(subscriptionId: string, token: string): { ok: boolean; errors: string[] } {
  const db = repo.load();
  const sub = db.alertSubscriptions.find(s => s.id === subscriptionId);
  if (!sub || sub.unsubscribeTokenHash !== hashToken(token)) return { ok: false, errors: ["unsubscribe_token_invalid"] };
  sub.unsubscribedAt = new Date().toISOString();
  for (const item of db.emailOutbox)
    if (item.to === sub.email && item.status === "queued") item.status = "suppressed";
  audit(db, "student", "alert_unsubscribed");
  repo.save(db);
  return { ok: true, errors: [] };
}
function queueEmail(db: DbShape, item: Omit<EmailOutboxItem, "id" | "status" | "attempts" | "createdAt">): boolean {
  if (db.emailOutbox.some(x => x.dedupeKey === item.dedupeKey && x.status !== "failed")) return false;
  db.emailOutbox.push({ ...item, id: randomUUID(), status: "queued", attempts: 0, createdAt: new Date().toISOString() });
  return true;
}
/** Match consented alerts against published listings; queue, never send here. */
export function queueAlertEmails(siteUrl = "https://roost-au.vercel.app"): number {
  const db = repo.load(); let queued = 0;
  for (const sub of db.alertSubscriptions) {
    if (sub.unsubscribedAt) continue;
    const criteria = sub.criteria as AlertCriteria;
    const fresh = db.listings.filter(l => l.status === "published" && alertMatches(l, criteria)
      && !sub.lastMatchedListingIds.includes(l.id));
    for (const l of fresh.slice(0, 10)) {
      if (queueEmail(db, { kind: "alert", to: sub.email,
        subject: `Roost: new place in ${l.suburb}`,
        body: `${l.title} in ${l.suburb} matches your saved search.\n${siteUrl}/search\n\n` +
          `You consented to Roost alerts. Unsubscribe in one click from your alert settings or reply UNSUBSCRIBE.`,
        dedupeKey: `alert:${sub.id}:${l.id}` })) queued++;
      sub.lastMatchedListingIds.push(l.id);
    }
    sub.lastMatchedListingIds = sub.lastMatchedListingIds.slice(-200);
  }
  repo.save(db); return queued;
}
export type EmailSender = (item: EmailOutboxItem) => Promise<{ ok: boolean; error?: string }>;
/** Drain outbox through an injected provider sender. No sender = no send. */
export async function processEmailOutbox(send?: EmailSender, limit = 50):
  Promise<{ sent: number; failed: number; queued: number }> {
  const db = repo.load();
  const pending = db.emailOutbox.filter(x => x.status === "queued").slice(0, limit);
  if (!send) return { sent: 0, failed: 0, queued: pending.length };
  let sent = 0, failed = 0;
  for (const item of pending) {
    item.attempts++;
    try {
      const r = await send(structuredClone(item));
      if (r.ok) { item.status = "sent"; item.sentAt = new Date().toISOString(); sent++; }
      else { item.lastError = (r.error ?? "send_failed").slice(0, 200); if (item.attempts >= 3) item.status = "failed"; failed++; }
    } catch (e) {
      item.lastError = (e as Error).message.slice(0, 200);
      if (item.attempts >= 3) item.status = "failed"; failed++;
    }
  }
  repo.save(db);
  return { sent, failed, queued: db.emailOutbox.filter(x => x.status === "queued").length };
}
export function moderateWantedReply(replyId: string, action: "deliver" | "reject", actor = "moderator-dev"):
  { ok: boolean; errors: string[]; reply?: WantedReply } {
  const db = repo.load();
  const reply = db.wantedReplies.find(r => r.id === replyId);
  if (!reply || reply.status !== "pending_moderation") return { ok: false, errors: ["not_in_moderation_queue"] };
  reply.status = action === "deliver" ? "delivered" : "rejected";
  audit(db, actor, `wanted_reply_${reply.status}`, { type: "wanted", id: reply.wantedId });
  repo.save(db);
  return { ok: true, errors: [], reply };
}
export function openRelayThread(input: { listingId?: string; wantedId?: string; participantA: string; participantB: string }):
  { ok: boolean; errors: string[]; thread?: RelayThread } {
  if (!input.participantA.trim() || !input.participantB.trim() || input.participantA === input.participantB)
    return { ok: false, errors: ["relay_participants_invalid"] };
  const db = repo.load();
  const thread: RelayThread = { id: randomUUID(), listingId: input.listingId, wantedId: input.wantedId,
    participantA: scrubContactDetails(input.participantA.trim()).text,
    participantB: scrubContactDetails(input.participantB.trim()).text,
    status: "open", createdAt: new Date().toISOString() };
  db.relayThreads.push(thread); repo.save(db);
  return { ok: true, errors: [], thread };
}
export function postRelayMessage(threadId: string, sender: string, body: string, rateKey = "anon"):
  { ok: boolean; errors: string[]; message?: RelayMessage } {
  const db = repo.load();
  if (!checkRate(db, `relay:${rateKey}`, 30)) { repo.save(db); return { ok: false, errors: ["rate_limited_try_later"] }; }
  const thread = db.relayThreads.find(t => t.id === threadId);
  if (!thread || thread.status !== "open") return { ok: false, errors: ["relay_thread_closed"] };
  if (![thread.participantA, thread.participantB].includes(sender)) return { ok: false, errors: ["relay_sender_not_participant"] };
  if (body.trim().length < 1 || body.length > 2000) return { ok: false, errors: ["message_length_invalid"] };
  const clean = scrubContactDetails(body);
  const message: RelayMessage = { id: randomUUID(), threadId, sender, body: clean.text,
    status: "pending_moderation", contactDetailsScrubbed: clean.scrubbed, at: new Date().toISOString() };
  db.relayMessages.push(message); repo.save(db);
  return { ok: true, errors: [], message };
}
export function moderateRelayMessage(messageId: string, action: "deliver" | "reject" | "block_thread", actor = "moderator-dev"):
  { ok: boolean; errors: string[]; message?: RelayMessage } {
  const db = repo.load();
  const message = db.relayMessages.find(m => m.id === messageId);
  if (!message || message.status !== "pending_moderation") return { ok: false, errors: ["not_in_moderation_queue"] };
  message.status = action === "deliver" ? "delivered" : "rejected";
  if (action === "block_thread") {
    const thread = db.relayThreads.find(t => t.id === message.threadId);
    if (thread) thread.status = "blocked";
  }
  audit(db, actor, `relay_message_${message.status}`);
  repo.save(db);
  return { ok: true, errors: [], message };
}
/** Idempotent Stripe-event application. Signature verification happens in
 *  lib/stripe.ts before this is called; payments stay off in demo. */
export function applyPaymentEvent(event: { providerEventId: string; type: string; promotionId?: string;
  amountCents?: number; currency?: string }): { ok: boolean; duplicate?: boolean; errors: string[] } {
  const db = repo.load();
  if (db.paymentEvents.some(e => e.providerEventId === event.providerEventId))
    return { ok: true, duplicate: true, errors: [] };
  db.paymentEvents.push({ id: randomUUID(), ...event, processedAt: new Date().toISOString() });
  const promo = event.promotionId ? db.promotions.find(p => p.id === event.promotionId) : undefined;
  if (promo && event.type === "checkout.session.completed") {
    if (event.amountCents !== undefined && event.amountCents !== promo.totalCents) {
      repo.save(db); return { ok: false, errors: ["payment_amount_mismatch"] };
    }
    promo.status = "active"; promo.paymentRef = event.providerEventId;
    promo.startsAt = new Date().toISOString();
    promo.endsAt = new Date(Date.now() + promo.weeks * 7 * 86_400_000).toISOString();
  }
  if (promo && (event.type === "charge.refunded" || event.type === "checkout.session.expired"))
    promo.status = event.type === "charge.refunded" ? "refunded" : "expired";
  audit(db, "system", `payment_${event.type}`);
  repo.save(db);
  return { ok: true, errors: [] };
}
/** Daily job: expire stale, queue reconfirm reminders + alert emails. */
export function runDailyJobs(now = new Date()): { expired: number; remindersQueued: number; alertsQueued: number } {
  const expired = expireStale(now);
  const db = repo.load(); let remindersQueued = 0;
  for (const l of db.listings) {
    if (l.status !== "published") continue;
    const expiresInMs = new Date(l.expiresAt).getTime() - now.getTime();
    const contact = db.posterContacts[l.id];
    if (contact && expiresInMs > 0 && expiresInMs <= 48 * 3_600_000) {
      if (queueEmail(db, { kind: "reconfirm_reminder", to: contact,
        subject: "Roost: is your room still available?",
        body: `Your listing "${l.title}" expires soon. Reconfirm on Roost to keep it live, or let it expire if filled.`,
        dedupeKey: `reconfirm:${l.id}:${l.expiresAt}` })) remindersQueued++;
    }
  }
  repo.save(db);
  const alertsQueued = queueAlertEmails();
  return { expired, remindersQueued, alertsQueued };
}
export function functionalStatus() {
  const db = repo.load();
  return { listings: db.listings.length, wanted: db.wanted.length,
    alertSubscriptions: db.alertSubscriptions.filter(s => !s.unsubscribedAt).length,
    emailQueued: db.emailOutbox.filter(x => x.status === "queued").length,
    relayThreads: db.relayThreads.length,
    pendingModeration: db.listings.filter(l => l.status === "pending_moderation").length
      + db.wanted.filter(w => w.status === "pending_moderation").length
      + db.wantedReplies.filter(r => r.status === "pending_moderation").length
      + db.relayMessages.filter(m => m.status === "pending_moderation").length,
    promotions: db.promotions.length, paymentEvents: db.paymentEvents.length };
}
