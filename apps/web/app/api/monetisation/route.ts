import { NextResponse } from "next/server";
import { isPublicDemoMode, monetisationState } from "../../../lib/env";
import { createAdBidDraft, createPromotionDraft } from "../../../lib/store";
export const dynamic = "force-dynamic";
export async function GET(){ return NextResponse.json({ ...monetisationState(), publicDemo: isPublicDemoMode() }); }
export async function POST(req:Request){
  if (isPublicDemoMode()) return NextResponse.json(
    { ok:false, errors:["public_demo_read_only_submissions_disabled"] }, { status:403 });
  const state=monetisationState(); const b=await req.json().catch(()=>null);
  if(!b) return NextResponse.json({ok:false,errors:["body_required"]},{status:400});
  // Drafts are safe to create; activation/payment stays off until launch switches.
  if(b.kind==="promotion") { const r=createPromotionDraft(String(b.listingId??""),Number(b.weeks??1));
    return NextResponse.json({...r,state,note:"Draft only. No payment taken; promotion starts after moderation and launch enablement."},{status:r.ok?201:422}); }
  if(b.kind==="ad_bid") { const r=createAdBidDraft(b.bid??{});
    return NextResponse.json({...r,state,note:"Draft auto-bid only. No ad served and no payment taken."},{status:r.ok?201:422}); }
  return NextResponse.json({ok:false,errors:["kind_invalid"]},{status:400});
}
