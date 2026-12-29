import { NextResponse } from "next/server";
import { applyPaymentEvent } from "../../../../lib/store";
import { verifyStripeWebhook, StripeError } from "../../../../lib/stripe";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const rawBody = await req.text();
  try {
    const event = verifyStripeWebhook({ rawBody, signatureHeader: req.headers.get("stripe-signature") });
    const obj = event.data.object as Record<string, unknown>;
    const metadata = (obj.metadata ?? {}) as Record<string, unknown>;
    const promotionId = typeof metadata.promotion_id === "string" ? metadata.promotion_id
      : typeof obj.client_reference_id === "string" ? obj.client_reference_id : undefined;
    const result = applyPaymentEvent({ providerEventId: event.id, type: event.type, promotionId,
      amountCents: typeof obj.amount_total === "number" ? obj.amount_total : undefined,
      currency: typeof obj.currency === "string" ? obj.currency : undefined });
    return NextResponse.json({ received:true, ...result }, { status: result.ok ? 200 : 422 });
  } catch (e) {
    const code = e instanceof StripeError ? e.code : "invalid_webhook_event";
    return NextResponse.json({ received:false, errors:[code] }, { status:400 });
  }
}
