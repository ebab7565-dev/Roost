import { NextResponse } from "next/server";
import { reconfirm } from "../../../lib/store";
import { isPublicDemoMode } from "../../../lib/env";
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json(
    { ok: false, errors: ["public_demo_read_only_submissions_disabled"] }, { status: 403 });
  const b = await req.json().catch(() => null);
  const r = reconfirm(String(b?.id ?? ""), String(b?.token ?? ""));
  return NextResponse.json(r, { status: r.ok ? 200 : 422 });
}
