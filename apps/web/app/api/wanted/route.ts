import { NextResponse } from "next/server";
import { listWanted, postWanted, wantedDemandPreview } from "../../../lib/store";
import { isPublicDemoMode, isResearchCatalogueMode } from "../../../lib/env";
import { stagingObservations } from "../../data";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  if (p.get("preview") === "1") {
    // Aggregate-only demand preview for posters: count + median budget,
    // never wanted posts, notes or identities.
    const demand = wantedDemandPreview({
      campusSlug: p.get("campus") ?? "monash-clayton",
      type: (p.get("type") as never) ?? "room",
      trueCostPerWeek: Number(p.get("trueCost") ?? 0),
      availableFrom: p.get("availableFrom") ?? undefined,
      leaseWeeks: p.get("leaseWeeks") ? Number(p.get("leaseWeeks")) : undefined,
    });
    return NextResponse.json({ demand });
  }
  return NextResponse.json({ wanted: listWanted(p.get("campus") ?? undefined,
    isResearchCatalogueMode() ? stagingObservations : []) });
}
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json(
    { ok: false, errors: ["public_demo_read_only_submissions_disabled"] }, { status: 403 });
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ ok:false, errors:["body_required"] }, { status:400 });
  const r = postWanted(b, req.headers.get("x-forwarded-for") ?? "anon");
  return NextResponse.json({ ...r, note: r.ok ? "Held for moderation before publishing (14 days once approved). Contact stays relay-only." : undefined }, { status: r.ok ? 201 : 422 });
}
