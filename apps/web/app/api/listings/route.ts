import { NextResponse } from "next/server";
import { publicSearch, submitListing } from "../../../lib/store";
import { seedListings, stagingObservations, stagingObservationsForCampus } from "../../data";
import { isPublicDemoMode, isResearchCatalogueMode, monetisationState } from "../../../lib/env";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const prod = process.env.NESTEGG_PRODUCTION_MODE === "1";
  const staging = isResearchCatalogueMode();
  const publicDemo = isPublicDemoMode();
  const catalogue = [...seedListings, ...(p.get("campus")
    ? stagingObservationsForCampus(p.get("campus")!) : stagingObservations)];
  const listings = publicSearch({
    campusSlug: p.get("campus") ?? undefined, suburb: p.get("q") ?? undefined,
    type: (p.get("type") as never) ?? undefined,
    maxTrueCost: p.get("max") ? Number(p.get("max")) : undefined,
    availableBy: p.get("availableBy") ?? undefined,
    minLeaseWeeks: p.get("minLease") ? Number(p.get("minLease")) : undefined,
    household: p.get("household") ?? undefined,
    maxHousehold: p.get("maxHousehold") ? Number(p.get("maxHousehold")) : undefined,
    maxPtMinutes: p.get("maxPt") ? Number(p.get("maxPt")) : undefined,
    city: p.get("city") ?? undefined,
    furnishedOnly: p.get("furnished") === "1",
    ensuiteOnly: p.get("ensuite") === "1",
    billsIncludedOnly: p.get("billsIncluded") === "1",
    availableByHard: Boolean(p.get("availableBy")),
    sort: (p.get("sort") as never) ?? undefined,
    includeIllustrative: !prod && !publicDemo && p.get("illustrative") === "1",
    includeStagingObservations: !prod && staging,
  }, catalogue);
  // Price-context sample: the UNFILTERED campus set (same gates), compact.
  // Percentile vs filtered results would be biased and mislabelled.
  const priceSample = p.get("campus") ? publicSearch({
    campusSlug: p.get("campus")!, includeStagingObservations: !prod && staging,
  }, catalogue).map(l => ({ type: l.type, campusSlug: l.campusSlug,
    campusSlugs: l.campusSlugs, illustrative: l.illustrative,
    rentPerWeek: l.rentPerWeek, billsIncluded: l.billsIncluded,
    estimatedBillsPerWeek: l.estimatedBillsPerWeek })) : [];
  return NextResponse.json({ listings, priceSample, publicDemo, monetisation: monetisationState(),
    illustrativeIncluded: !prod && !publicDemo && p.get("illustrative") === "1",
    stagingObservationsIncluded: !prod && staging,
    researchObservationsIncluded: !prod && staging,
    realSourceCount: listings.filter(l => l.observationKind === "public_source").length });
}
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json(
    { ok: false, errors: ["public_demo_read_only_submissions_disabled"] }, { status: 403 });
  const body = await req.json().catch(() => null);
  if (!body?.listing) return NextResponse.json({ ok:false, errors:["body_required"] }, { status:400 });
  const r = submitListing({ ...body.listing, rightsStatus:"rights_holder_supplied",
    lastConfirmedAt:new Date().toISOString() }, String(body.posterContact ?? ""), req.headers.get("x-forwarded-for") ?? "anon");
  return NextResponse.json(r, { status: r.ok ? 201 : 422 });
}
