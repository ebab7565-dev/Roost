import { NextResponse } from "next/server";
import { sendEnquiry } from "../../../lib/store";
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const r = sendEnquiry(String(b?.id ?? ""), String(b?.message ?? ""), String(b?.replyTo ?? ""),
    req.headers.get("x-forwarded-for") ?? "anon");
  return NextResponse.json({ ...r, note: r.scrubbed
    ? "Contact details were removed from your message — keep contact on Nestegg relay. Dev relay: stored locally, no email sent."
    : "Dev relay: stored locally, no email sent, poster contact never exposed." },
    { status: r.ok ? 201 : 422 });
}
