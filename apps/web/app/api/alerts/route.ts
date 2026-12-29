import { NextResponse } from "next/server";
import { isPublicDemoMode } from "../../../lib/env";
import { subscribeAlert, unsubscribeAlert } from "../../../lib/store";
export const dynamic = "force-dynamic";
const demo = () => NextResponse.json({ ok:false, errors:["public_demo_read_only_submissions_disabled"] }, { status:403 });
export async function POST(req: Request) {
  if (isPublicDemoMode()) return demo();
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ ok:false, errors:["body_required"] }, { status:400 });
  if (b.action === "unsubscribe") {
    const r = unsubscribeAlert(String(b.subscriptionId ?? ""), String(b.token ?? ""));
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  }
  const r = subscribeAlert(String(b.email ?? ""), b.criteria ?? {}, b.consented === true,
    req.headers.get("x-forwarded-for") ?? "anon");
  // Never echo email back; token is the subscriber's unsubscribe credential.
  return NextResponse.json({ ok:r.ok, errors:r.errors,
    subscriptionId:r.subscription?.id, unsubscribeToken:r.unsubscribeToken,
    note:r.ok ? "Alert saved. Email sends only when hosted email is approved and switched on." : undefined },
    { status: r.ok ? 201 : 422 });
}
