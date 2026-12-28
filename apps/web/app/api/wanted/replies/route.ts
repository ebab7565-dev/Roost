import { NextResponse } from "next/server";
import { replyToWanted } from "../../../../lib/store";
import { isPublicDemoMode } from "../../../../lib/env";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json({ok:false,errors:["public_demo_read_only_submissions_disabled"]},{status:403});
  const b = await req.json().catch(()=>null);
  if (!b) return NextResponse.json({ok:false,errors:["body_required"]},{status:400});
  const r = replyToWanted(String(b.wantedId??""), String(b.senderName??""), String(b.message??""), req.headers.get("x-forwarded-for") ?? "anon");
  return NextResponse.json({...r,note:r.ok?"Reply held for moderation inside Roost. No contact details were shared.":undefined},{status:r.ok?201:422});
}
