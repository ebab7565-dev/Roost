import { NextResponse } from "next/server";
import { launchReadiness } from "../../../lib/env";
import { functionalStatus } from "../../../lib/store";
export const dynamic = "force-dynamic";
export async function GET() {
  const readiness = launchReadiness();
  return NextResponse.json({ ok: true, readiness,
    // Counts only; no personal data, no secret values.
    counts: readiness.mode === "public_demo" ? undefined : functionalStatus() });
}
