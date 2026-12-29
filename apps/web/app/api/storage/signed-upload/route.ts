import { NextResponse } from "next/server";
import { createHostedProviders } from "../../../../lib/providers";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token) return NextResponse.json({ ok:false, errors:["authentication_required"] }, { status:401 });
  const providers = createHostedProviders();
  const auth = await providers.auth.verifySession(token);
  if (!auth.ok) return NextResponse.json({ ok:false, errors:[auth.error], missing:auth.missing }, { status:401 });
  const b = await req.json().catch(() => null);
  const path = String(b?.path ?? "");
  if (!/^[A-Za-z0-9/_-]+\.(jpg|jpeg|png|webp)$/i.test(path) || path.includes(".."))
    return NextResponse.json({ ok:false, errors:["upload_path_invalid"] }, { status:400 });
  const result = await providers.storage.createSignedUploadUrl({ path });
  if (!result.ok) return NextResponse.json({ ok:false, errors:[result.error], missing:result.missing },
    { status: result.error === "not_configured" || result.error === "disabled_in_demo" ? 503 : 502 });
  return NextResponse.json({ ok:true, bucket:result.bucket, path:result.path,
    signedUrl:result.signedUrl, note:"Photo enters moderation pending with rights record before display." });
}
