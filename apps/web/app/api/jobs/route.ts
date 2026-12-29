import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { isPublicDemoMode } from "../../../lib/env";
import { processEmailOutbox, runDailyJobs } from "../../../lib/store";
import { createHostedProviders, providerStatus } from "../../../lib/providers";
export const dynamic = "force-dynamic";
function authorised(req: Request): boolean {
  const secret = process.env.ROOST_CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !given || secret.length !== given.length) return false;
  return timingSafeEqual(Buffer.from(secret), Buffer.from(given));
}
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json(
    { ok:false, errors:["public_demo_jobs_disabled"] }, { status:403 });
  if (!authorised(req)) return NextResponse.json({ ok:false, errors:["cron_secret_required"] }, { status:401 });
  const jobs = runDailyJobs();
  const email = providerStatus().email.configured
    ? await processEmailOutbox(async item => {
        const r = await createHostedProviders().email.send({
          to: item.to, subject: item.subject, text: item.body, idempotencyKey: item.dedupeKey });
        return r.ok ? { ok:true } : { ok:false, error:r.error };
      })
    : { sent:0, failed:0, queued:jobs.alertsQueued + jobs.remindersQueued };
  return NextResponse.json({ ok:true, ...jobs, email });
}
