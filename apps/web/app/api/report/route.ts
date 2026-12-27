import { NextResponse } from "next/server";
import { reportListing, reportWanted } from "../../../lib/store";
import { isPublicDemoMode } from "../../../lib/env";
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json(
    { ok: false, errors: ["public_demo_read_only_submissions_disabled"] }, { status: 403 });
  const b = await req.json().catch(() => null);
  const rateKey = req.headers.get("x-forwarded-for") ?? "anon";
  const r = b?.targetType === "wanted"
    ? reportWanted(String(b?.id ?? ""), String(b?.reason ?? "reported"), rateKey)
    : reportListing(String(b?.id ?? ""), String(b?.reason ?? "reported"), rateKey);
  return NextResponse.json(r, { status: r.ok ? 200 : 422 });
}
