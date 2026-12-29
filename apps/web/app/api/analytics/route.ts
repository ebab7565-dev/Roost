import { NextResponse } from "next/server";
import { isPublicDemoMode } from "../../../lib/env";
import { createAnalytics } from "../../../lib/analytics";
export const dynamic = "force-dynamic";
const analytics = createAnalytics({ consent: () =>
  process.env.ROOST_ANALYTICS_ENABLED === "1" && !isPublicDemoMode() });
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (b?.consented !== true)
    return NextResponse.json({ recorded:false, reason:"consent_not_granted" });
  const result = await analytics.track({ event:b.event, properties:b.properties });
  return NextResponse.json(result, { status: result.recorded ? 202 : 422 });
}
export async function GET() {
  return NextResponse.json({ enabled: process.env.ROOST_ANALYTICS_ENABLED === "1" && !isPublicDemoMode(),
    aggregate: analytics.snapshot() });
}
