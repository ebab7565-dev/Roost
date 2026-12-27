import { NextResponse } from "next/server";
import { sendEnquiry } from "../../../lib/store";
import { isPublicDemoMode } from "../../../lib/env";
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json(
    { ok: false, errors: ["public_demo_read_only_submissions_disabled"] }, { status: 403 });
  const b = await req.json().catch(() => null);
  const r = sendEnquiry(String(b?.id ?? ""), String(b?.message ?? ""), String(b?.replyTo ?? ""),
    req.headers.get("x-forwarded-for") ?? "anon");
  return NextResponse.json({ ...r, note: r.scrubbed
    ? "Contact details were removed from your message — keep contact on Roost relay. Dev relay: stored locally, no email sent."
    : "Dev relay: stored locally, no email sent, poster contact never exposed." },
    { status: r.ok ? 201 : 422 });
}
