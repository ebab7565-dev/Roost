import { NextResponse } from "next/server";
import { createHostedProviders } from "../../../../lib/providers";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token) return NextResponse.json({ ok:false, errors:["authentication_required"] }, { status:401 });
  const result = await createHostedProviders().auth.verifySession(token);
  if (!result.ok) return NextResponse.json({ ok:false, errors:[result.error], missing:result.missing },
    { status: result.error === "not_configured" || result.error === "disabled_in_demo" ? 503 : 401 });
  return NextResponse.json({ ok:true, userId:result.session.userId, role:result.session.role,
    expiresAt:result.session.expiresAt });
}
