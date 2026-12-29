import { NextResponse } from "next/server";
import { isPublicDemoMode } from "../../../lib/env";
import { openRelayThread, postRelayMessage } from "../../../lib/store";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json(
    { ok:false, errors:["public_demo_read_only_submissions_disabled"] }, { status:403 });
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ ok:false, errors:["body_required"] }, { status:400 });
  if (b.action === "open") {
    const r = openRelayThread({ listingId:b.listingId, wantedId:b.wantedId,
      participantA:String(b.participantA ?? ""), participantB:String(b.participantB ?? "") });
    return NextResponse.json(r, { status: r.ok ? 201 : 422 });
  }
  const r = postRelayMessage(String(b.threadId ?? ""), String(b.sender ?? ""), String(b.body ?? ""),
    req.headers.get("x-forwarded-for") ?? "anon");
  return NextResponse.json({ ...r, note:r.ok ? "Held for moderation inside Roost. Contact details removed." : undefined },
    { status: r.ok ? 201 : 422 });
}
