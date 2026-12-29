import { NextResponse } from "next/server";
import { isPublicDemoMode, monetisationState } from "../../../../lib/env";
import { createPromotionDraft } from "../../../../lib/store";
import { createCheckoutSession, stripeConfigState, StripeError } from "../../../../lib/stripe";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (isPublicDemoMode()) return NextResponse.json(
    { ok:false, errors:["public_demo_payments_disabled"] }, { status:403 });
  const state = monetisationState();
  if (!state.promotionsEnabled || !stripeConfigState().enabled)
    return NextResponse.json({ ok:false, errors:["payments_not_enabled"], state }, { status:503 });
  const b = await req.json().catch(() => null);
  if (!b?.listingId) return NextResponse.json({ ok:false, errors:["listing_id_required"] }, { status:400 });
  const draft = createPromotionDraft(String(b.listingId), Number(b.weeks ?? 1));
  if (!draft.ok || !draft.promotion) return NextResponse.json(draft, { status:422 });
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://roost-au.vercel.app";
  try {
    const session = await createCheckoutSession({
      amountCents: 999, quantity: draft.promotion.weeks,
      productName: "Roost promoted listing (per week)",
      successUrl: `${site}/operator?promotion=success`, cancelUrl: `${site}/operator?promotion=cancelled`,
      idempotencyKey: `promo_${draft.promotion.id}`,
      clientReferenceId: draft.promotion.id,
      metadata: { promotion_id: draft.promotion.id, listing_id: draft.promotion.listingId },
    });
    return NextResponse.json({ ok:true, promotion:draft.promotion, checkout:session }, { status:201 });
  } catch (e) {
    const code = e instanceof StripeError ? e.code : "stripe_api_error";
    return NextResponse.json({ ok:false, errors:[code], promotion:draft.promotion }, { status:502 });
  }
}
