import { NextResponse } from "next/server";
import { devModerationAllowed, moderate, moderateWanted, moderationQueue } from "../../../lib/store";
export const dynamic = "force-dynamic";
// DEV ONLY: no moderator auth provider yet. Off unless NESTEGG_ALLOW_DEV_MODERATION=1
// (local loop only) and always off with NESTEGG_PRODUCTION_MODE=1. Production
// requires a moderator/admin session (lib/auth.ts); never expose unauthenticated.
const denied = () => NextResponse.json(
  { ok: false, errors: ["dev_moderation_disabled_set_NESTEGG_ALLOW_DEV_MODERATION_for_local_loop"] },
  { status: 403 });
export async function GET() {
  if (!devModerationAllowed()) return denied();
  return NextResponse.json(moderationQueue());
}
export async function POST(req: Request) {
  if (!devModerationAllowed()) return denied();
  const b = await req.json().catch(() => null);
  if (!b?.id || !b?.action) return NextResponse.json({ ok:false, errors:["id_and_action_required"] }, { status:400 });
  const r = b.targetType === "wanted"
    ? moderateWanted(b.id, b.action, "moderator-dev", b.reason)
    : moderate(b.id, b.action, "moderator-dev", b.reason);
  return NextResponse.json(r, { status: r.ok ? 200 : 422 });
}
