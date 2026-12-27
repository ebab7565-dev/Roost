import { NextResponse } from "next/server";
import { reconfirm } from "../../../lib/store";
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const r = reconfirm(String(b?.id ?? ""), String(b?.token ?? ""));
  return NextResponse.json(r, { status: r.ok ? 200 : 422 });
}
