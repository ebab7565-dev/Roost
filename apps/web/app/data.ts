import { expiresAtFor, riskFlags, type ListingRecord, type ListingType } from "@roost/core";
import { createHash } from "node:crypto";
import { estimateForSuburb } from "@roost/geo";
import observationsJson from "./observations.json";
/**
 * Illustrative seed only. Quarantined: search excludes it unless the
 * illustrative toggle is explicitly on (off by default, and forced off when
 * NESTEGG_PRODUCTION_MODE=1). Never present as live inventory.
 */
const base = { campusSlug: "monash-clayton", consentStatus: "granted" as const,
  rightsStatus: "rights_holder_supplied" as const, rightToListDeclared: true,
  status: "published" as const, createdAt: "2026-12-27T00:00:00Z",
  lastConfirmedAt: "2026-12-27T00:00:00Z", expiresAt: "2027-01-10T00:00:00Z",
  riskFlags: [], illustrative: true, billsEstimateStated: true };
export const seedListings: ListingRecord[] = [
  { ...base, id:"seed-clayton-room", title:"Room near Monash Clayton", suburb:"Clayton", type:"room", rentPerWeek:250, billsIncluded:false, estimatedBillsPerWeek:30, bond:1000, ptMinutes:12, ptMode:"601 bus (est.)", ptBasis:"estimate_fixture_timetable", nearestPtDistanceKm:0.4, nearestPtStop:"Clayton (Wellington Rd) [fixture]", distanceKm:2.1, bedrooms:4, bathrooms:2, availableFrom:"2027-02-01", leaseWeeks:26, householdCount:3, ageRange:"19–23", genderSplit:"M+F", description:"Illustrative seed listing for layout and ranking tests." },
  { ...base, id:"seed-huntingdale-sublet", title:"Exchange sublet near Huntingdale Station", suburb:"Huntingdale", type:"sublet", rentPerWeek:230, billsIncluded:true, estimatedBillsPerWeek:0, bond:920, ptMinutes:18, ptMode:"Train + 601 bus (est.)", ptBasis:"estimate_fixture_timetable", nearestPtDistanceKm:0.5, nearestPtStop:"Huntingdale Station [fixture]", distanceKm:3.4, bedrooms:3, bathrooms:1, availableFrom:"2027-01-15", leaseWeeks:20, householdCount:2, ageRange:"20–24", genderSplit:"F", description:"Illustrative seed listing. Consent status would be shown on a real listing." },
  { ...base, id:"seed-oakleigh-transfer", title:"Lease transfer in Oakleigh", suburb:"Oakleigh", type:"lease_transfer", rentPerWeek:290, billsIncluded:false, estimatedBillsPerWeek:35, bond:1160, ptMinutes:25, ptMode:"900 bus (est.)", ptBasis:"estimate_fixture_timetable", nearestPtDistanceKm:0.5, nearestPtStop:"Oakleigh Station [fixture]", distanceKm:5.2, bedrooms:3, bathrooms:2, availableFrom:"2027-03-01", leaseWeeks:52, householdCount:2, description:"Illustrative seed listing with no age/gender listed." },
];

/**
 * Real-source staging catalogue: factual observations from individual public
 * pages (source link + checked date + confidence on every card), original
 * Roost summaries, licensed suburb photography. Private staging and the
 * labelled read-only public demo only — API excludes these in production
 * mode. Proper rights/partner methodology is a commercial-launch gate.
 */
interface ObservationJson {
  city?: string;
  title: string; suburb: string; type: string; rentPerWeek: number;
  billsIncluded?: boolean | null; billsEstimatePerWeek?: number | null;
  bond?: number | null; availableFrom?: string | null; leaseWeeks?: number | null;
  leaseMonths?: number | null; minStay?: string | null;
  bedrooms?: number | null; bathrooms?: number | null; householdCount?: number | null;
  ageRange?: string | null; genderSplit?: string | null;
  furnished?: boolean | null; ensuite?: boolean | null;
  campusSlugs?: string[];
  listedAddress?: string | null;
  addressPrecision?: "exact" | "street" | "suburb" | null;
  latitude?: number | null; longitude?: number | null;
  geocodeSource?: string | null;
  sourceName: string; sourceUrl: string; checkedAt: string;
  confidence: "high" | "medium" | "low"; summary: string; notes?: string;
}
export const observationCatalogue = observationsJson as ObservationJson[];
function observationToRecord(o: ObservationJson, campusSlug: string): ListingRecord {
  const pt = estimateForSuburb(o.suburb, campusSlug);
  const type = (["room","sublet","lease_transfer","studio","whole_property","homestay"]
    .includes(o.type) ? o.type : "room") as ListingType;
  const campusSlugs = o.campusSlugs?.length ? o.campusSlugs : ["monash-clayton"];
  return {
    // Campus-suffixed id: the same place serving two campuses has a
    // campus-specific PT estimate, so each campus view is its own record.
    id: `obs-${createHash("sha256").update(`${o.sourceUrl}|${o.title}|${o.listedAddress ?? ""}|${o.rentPerWeek}`).digest("hex").slice(0, 12)}-${campusSlug}`,
    title: o.title, suburb: o.suburb, city: o.city ?? "Melbourne", campusSlug, campusSlugs, type,
    rentPerWeek: o.rentPerWeek, billsIncluded: o.billsIncluded ?? false,
    billsUnknown: o.billsIncluded === null || o.billsIncluded === undefined,
    billsEstimateStated: o.billsEstimatePerWeek !== null && o.billsEstimatePerWeek !== undefined,
    estimatedBillsPerWeek: o.billsIncluded ? 0 : (o.billsEstimatePerWeek ?? 35),
    bond: o.bond ?? undefined, availableFrom: o.availableFrom ?? undefined,
    // leaseMonths is a stated minimum, not a fixed term: kept in minStay
    // text only, never converted into a fake lease end date.
    leaseWeeks: o.leaseWeeks ?? undefined,
    minStay: o.minStay ?? undefined,
    bedrooms: o.bedrooms ?? undefined,
    bathrooms: o.bathrooms ?? undefined, householdCount: o.householdCount ?? undefined,
    ageRange: o.ageRange ?? undefined,
    genderSplit: (o.genderSplit === "M" || o.genderSplit === "F" || o.genderSplit === "M+F")
      ? o.genderSplit : undefined,
    // Backfill only where the source summary/notes state it plainly;
    // unknown stays unknown (dealbreaker filters hide unknowns).
    furnished: o.furnished ?? (/\bunfurnished\b/i.test(`${o.summary} ${o.notes ?? ""}`) ? false
      : /\bfurnished\b/i.test(`${o.summary} ${o.notes ?? ""}`) ? true : undefined),
    ensuite: o.ensuite ?? (/\bensuite\b/i.test(`${o.summary} ${o.notes ?? ""}`) ? true : undefined),
    description: o.summary, consentStatus: "not_asked" as const,
    listedAddress: o.listedAddress ?? undefined,
    addressPrecision: o.addressPrecision ?? "suburb",
    latitude: o.latitude ?? undefined, longitude: o.longitude ?? undefined,
    geocodeSource: o.geocodeSource ?? undefined,
    rightsStatus: "private_capture" as const, rightToListDeclared: false,
    sourceUrl: o.sourceUrl, sourceName: o.sourceName, sourceCheckedAt: o.checkedAt,
    observationNotes: o.notes, confidence: o.confidence, observationKind: "public_source" as const,
    status: "published" as const, createdAt: o.checkedAt, lastConfirmedAt: o.checkedAt,
    expiresAt: expiresAtFor(type, o.checkedAt),
    riskFlags: riskFlags({ rentPerWeek: o.rentPerWeek, consentStatus: "not_asked",
      bond: o.bond ?? undefined, type, description: o.summary }), illustrative: false,
    ptMinutes: pt.minutes, ptMode: pt.mode, distanceKm: pt.distanceKm, ptBasis: pt.basis,
    ptWalkMinutes: pt.walkMinutes, ptWaitMinutes: pt.waitMinutes, ptRideMinutes: pt.rideMinutes,
    nearestPtDistanceKm: pt.nearestPtDistanceKm, nearestPtStop: pt.nearestStop,
  };
}
/** Observations serving one campus, with that campus's PT estimate. */
export function stagingObservationsForCampus(campusSlug: string): ListingRecord[] {
  return observationCatalogue
    .filter(o => (o.campusSlugs?.length ? o.campusSlugs : ["monash-clayton"]).includes(campusSlug))
    .map(o => observationToRecord(o, campusSlug));
}
/** Every anchor view of every observation (Melbourne 443 views / 300 places
 *  plus Sydney/Brisbane/Perth/Adelaide research views checked 2026-12-28). */
export const stagingObservations: ListingRecord[] = observationCatalogue.flatMap(o =>
  (o.campusSlugs?.length ? o.campusSlugs : ["monash-clayton"])
    .map(campusSlug => observationToRecord(o, campusSlug)));
