import { NextResponse } from "next/server";
import { parsePastedText } from "@roost/ingest";
import { confirmRightsHolder, devModerationAllowed, saveCapture } from "../../../lib/store";
import { isPublicDemoMode } from "../../../lib/env";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json(
    { ok: false, errors: ["public_demo_read_only_submissions_disabled"] }, { status: 403 });
  const b = await req.json().catch(() => null);
  if (b?.action === "preview") return NextResponse.json(parsePastedText(String(b.text ?? "")));
  if (b?.action === "confirm_rights") {
    // No accounts yet, so rights-holder identity cannot be verified: dev-only
    // gate until auth exists. Private capture saving itself stays private.
    if (!devModerationAllowed()) return NextResponse.json(
      { ok:false, errors:["rights_confirmation_disabled_until_accounts_exist_dev_flag_required"] }, { status:403 });
    const r = confirmRightsHolder(String(b.id ?? ""), Boolean(b.declared));
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  }
  if (b?.action === "save") {
    const r = saveCapture({ ...b.listing, lastConfirmedAt:new Date().toISOString() }, Boolean(b.attestedOwnText), req.headers.get("x-forwarded-for") ?? "anon");
    return NextResponse.json(r, { status: r.ok ? 201 : 422 });
  }
  return NextResponse.json({ ok:false, errors:["unknown_action"] }, { status:400 });
}
