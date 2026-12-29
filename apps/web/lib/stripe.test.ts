import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  StripeError,
  createCheckoutSession,
  stripeConfigState,
  verifyStripeWebhook,
  type CreateCheckoutSessionInput,
  type StripeFetch,
} from "./stripe";
import type { EnvMap } from "./env";

// Fake, correctly shaped secrets. No test ever makes a live call: fetch is
// always injected, and webhook signatures are computed locally.
const SECRET_KEY = "sk_test_0123456789abcdef";
const WEBHOOK_SECRET = "whsec_0123456789abcdef";
const ENABLED_ENV: EnvMap = {
  ROOST_PAYMENTS_ENABLED: "1",
  STRIPE_SECRET_KEY: SECRET_KEY,
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
};

const INPUT: CreateCheckoutSessionInput = {
  amountCents: 999,
  quantity: 2,
  productName: "Roost promoted listing (per week)",
  successUrl: "https://roost.example/promote/success?session_id={CHECKOUT_SESSION_ID}",
  cancelUrl: "https://roost.example/promote/cancel",
  idempotencyKey: "promotion_123_attempt_1",
  clientReferenceId: "promotion_123",
  metadata: { listing_id: "listing_456", promotion_id: "promotion_123", weeks: "2" },
};

function fakeFetch(response: { ok?: boolean; status?: number; body: unknown }) {
  const calls: { url: string; init: Parameters<StripeFetch>[1] }[] = [];
  const fetchFn: StripeFetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: response.ok ?? true,
      status: response.status ?? 200,
      text: async () =>
        typeof response.body === "string" ? response.body : JSON.stringify(response.body),
    };
  };
  return { calls, fetchFn };
}

const SESSION_BODY = {
  id: "cs_test_abc123",
  url: "https://checkout.stripe.com/c/pay/cs_test_abc123",
  status: "open",
  expires_at: 1_800_000_000,
};

describe("stripe config gate (fail-closed)", () => {
  it("enabled only with switch on, both secrets, and no demo/staging", () => {
    expect(stripeConfigState(ENABLED_ENV)).toEqual({ enabled: true, reasons: [] });
    expect(stripeConfigState({})).toMatchObject({ enabled: false });
    expect(stripeConfigState({ ...ENABLED_ENV, ROOST_PAYMENTS_ENABLED: "true" }).reasons)
      .toContain("payments_disabled");
    expect(stripeConfigState({ ...ENABLED_ENV, NESTEGG_PUBLIC_DEMO: "1" }).reasons)
      .toContain("demo_or_staging_mode");
    expect(stripeConfigState({ ...ENABLED_ENV, NESTEGG_STAGING: "1" }).reasons)
      .toContain("demo_or_staging_mode");
  });

  it.each([
    ["payments switch off", { ...ENABLED_ENV, ROOST_PAYMENTS_ENABLED: undefined }],
    ["public demo", { ...ENABLED_ENV, NESTEGG_PUBLIC_DEMO: "1" }],
    ["staging", { ...ENABLED_ENV, NESTEGG_STAGING: "1" }],
    ["missing secret key", { ...ENABLED_ENV, STRIPE_SECRET_KEY: undefined }],
    ["missing webhook secret", { ...ENABLED_ENV, STRIPE_WEBHOOK_SECRET: "  " }],
    ["publishable key instead of secret", { ...ENABLED_ENV, STRIPE_SECRET_KEY: "pk_test_0123456789abcdef" }],
    ["malformed webhook secret", { ...ENABLED_ENV, STRIPE_WEBHOOK_SECRET: "not-a-secret" }],
  ])("checkout refuses with %s and never calls fetch", async (_label, env) => {
    const { calls, fetchFn } = fakeFetch({ body: SESSION_BODY });
    await expect(createCheckoutSession(INPUT, { env, fetchFn })).rejects.toMatchObject({
      code: "stripe_not_configured",
    });
    expect(calls).toHaveLength(0);
  });

  it("config state never exposes secret values", () => {
    expect(JSON.stringify(stripeConfigState(ENABLED_ENV))).not.toContain(SECRET_KEY);
    expect(JSON.stringify(stripeConfigState(ENABLED_ENV))).not.toContain(WEBHOOK_SECRET);
  });
});

describe("createCheckoutSession", () => {
  it("posts a form-encoded session to the fixed Stripe endpoint", async () => {
    const { calls, fetchFn } = fakeFetch({ body: SESSION_BODY });
    const session = await createCheckoutSession(INPUT, { env: ENABLED_ENV, fetchFn });

    expect(session).toEqual({
      id: "cs_test_abc123",
      url: "https://checkout.stripe.com/c/pay/cs_test_abc123",
      status: "open",
      expiresAt: new Date(1_800_000_000 * 1000).toISOString(),
    });
    expect(calls).toHaveLength(1);
    const call = calls[0]!;
    expect(call.url).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(call.init.method).toBe("POST");
    expect(call.init.headers).toEqual({
      Authorization: `Bearer ${SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": "promotion_123_attempt_1",
    });
    const form = new URLSearchParams(call.init.body);
    expect(form.get("mode")).toBe("payment"); // one-off, no auto-renew
    expect(form.get("line_items[0][quantity]")).toBe("2");
    expect(form.get("line_items[0][price_data][currency]")).toBe("aud");
    expect(form.get("line_items[0][price_data][unit_amount]")).toBe("999");
    expect(form.get("line_items[0][price_data][product_data][name]"))
      .toBe("Roost promoted listing (per week)");
    expect(form.get("client_reference_id")).toBe("promotion_123");
    expect(form.get("metadata[listing_id]")).toBe("listing_456");
    expect(form.get("success_url")).toContain("{CHECKOUT_SESSION_ID}");
    // No personal data fields are ever sent.
    expect(call.init.body).not.toContain("customer_email");
  });

  it.each([
    ["float amount", { amountCents: 9.99 }],
    ["amount below minimum", { amountCents: 10 }],
    ["zero quantity", { quantity: 0 }],
    ["quantity over promotion cap", { quantity: 13 }],
    ["blank product name", { productName: "  " }],
    ["short idempotency key", { idempotencyKey: "abc" }],
    ["idempotency key with spaces", { idempotencyKey: "has spaces in it" }],
    ["http success url", { successUrl: "http://roost.example/ok" }],
    ["credentialed cancel url", { cancelUrl: "https://user:pass@roost.example/no" }],
    ["contact metadata key", { metadata: { customer_email: "a@example.com" } }],
    ["email metadata value", { metadata: { note: "reach a@example.com" } }],
    ["free-text client reference", { clientReferenceId: "Sam Smith" }],
  ])("rejects %s before any request", async (_label, patch) => {
    const { calls, fetchFn } = fakeFetch({ body: SESSION_BODY });
    await expect(
      createCheckoutSession({ ...INPUT, ...patch }, { env: ENABLED_ENV, fetchFn }),
    ).rejects.toMatchObject({ code: "invalid_checkout_input" });
    expect(calls).toHaveLength(0);
  });

  it("allows http return URLs only on localhost", async () => {
    const { fetchFn } = fakeFetch({ body: SESSION_BODY });
    await expect(
      createCheckoutSession(
        { ...INPUT, successUrl: "http://localhost:3000/ok", cancelUrl: "http://127.0.0.1:3000/no" },
        { env: ENABLED_ENV, fetchFn },
      ),
    ).resolves.toMatchObject({ id: "cs_test_abc123" });
  });

  it("surfaces Stripe's error code without echoing its message or the secret", async () => {
    const { fetchFn } = fakeFetch({
      ok: false,
      status: 402,
      body: { error: { code: "card_declined", message: `declined for ${SECRET_KEY}` } },
    });
    const error = await createCheckoutSession(INPUT, { env: ENABLED_ENV, fetchFn })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StripeError);
    expect(error).toMatchObject({ code: "stripe_api_error", status: 402 });
    expect((error as Error).message).toContain("card_declined");
    expect((error as Error).message).not.toContain(SECRET_KEY);
  });

  it("wraps network failures without leaking request details", async () => {
    const fetchFn: StripeFetch = vi.fn(async () => {
      throw new Error(`boom ${SECRET_KEY}`);
    });
    const error = await createCheckoutSession(INPUT, { env: ENABLED_ENV, fetchFn })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "stripe_network_error" });
    expect((error as Error).message).not.toContain(SECRET_KEY);
  });

  it.each([
    ["non-JSON body", "not json"],
    ["live session for a test key", { ...SESSION_BODY, id: "cs_live_abc123" }],
    ["checkout URL on another host", { ...SESSION_BODY, url: "https://evil.example/pay" }],
    ["missing checkout URL", { id: "cs_test_abc123" }],
  ])("rejects %s in a 200 response", async (_label, body) => {
    const { fetchFn } = fakeFetch({ body });
    await expect(createCheckoutSession(INPUT, { env: ENABLED_ENV, fetchFn }))
      .rejects.toMatchObject({ code: "invalid_stripe_response" });
  });
});

describe("verifyStripeWebhook", () => {
  const NOW = 1_800_000_000;
  const eventBody = JSON.stringify({
    id: "evt_123abc",
    type: "checkout.session.completed",
    created: NOW - 10,
    livemode: false,
    data: { object: { id: "cs_test_abc123", payment_status: "paid" } },
  });

  function sign(body: string, timestamp = NOW, secret = WEBHOOK_SECRET): string {
    const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
    return `t=${timestamp},v1=${signature}`;
  }

  it("verifies a correctly signed event and parses it", () => {
    const event = verifyStripeWebhook({
      rawBody: eventBody,
      signatureHeader: sign(eventBody),
      env: ENABLED_ENV,
      nowSeconds: NOW,
    });
    expect(event).toMatchObject({
      id: "evt_123abc",
      type: "checkout.session.completed",
      created: NOW - 10,
      livemode: false,
    });
    expect(event.data.object).toEqual({ id: "cs_test_abc123", payment_status: "paid" });
  });

  it("accepts raw bytes and any matching v1 during secret rotation", () => {
    const header = `${sign(eventBody)},v1=${"0".repeat(64)}`;
    const event = verifyStripeWebhook({
      rawBody: new TextEncoder().encode(eventBody),
      signatureHeader: header, // rotation: an extra stale v1 is also present
      env: ENABLED_ENV,
      nowSeconds: NOW,
    });
    expect(event.id).toBe("evt_123abc");
  });

  it.each([
    ["tampered body", eventBody.replace("paid", "unpaid"), sign(eventBody)],
    ["wrong secret", eventBody, sign(eventBody, NOW, "whsec_ffffffffffffffff")],
    ["missing header", eventBody, undefined],
    ["malformed header", eventBody, "garbage"],
    ["no v1 signature", eventBody, `t=${NOW},v0=${"0".repeat(64)}`],
    ["duplicate timestamp", eventBody, `${sign(eventBody)},t=${NOW}`],
  ])("rejects %s", (_label, rawBody, signatureHeader) => {
    expect(() =>
      verifyStripeWebhook({ rawBody, signatureHeader, env: ENABLED_ENV, nowSeconds: NOW }),
    ).toThrowError(expect.objectContaining({ code: "invalid_webhook_signature" }));
  });

  it("rejects stale and far-future timestamps (replay protection)", () => {
    for (const timestamp of [NOW - 301, NOW + 301]) {
      expect(() =>
        verifyStripeWebhook({
          rawBody: eventBody,
          signatureHeader: sign(eventBody, timestamp),
          env: ENABLED_ENV,
          nowSeconds: NOW,
        }),
      ).toThrowError(expect.objectContaining({ code: "stale_webhook_timestamp" }));
    }
    // Inside the default 300s tolerance it verifies.
    expect(
      verifyStripeWebhook({
        rawBody: eventBody,
        signatureHeader: sign(eventBody, NOW - 300),
        env: ENABLED_ENV,
        nowSeconds: NOW,
      }).id,
    ).toBe("evt_123abc");
  });

  it("refuses even a validly signed event when payments are off or in demo", () => {
    for (const env of [
      { ...ENABLED_ENV, ROOST_PAYMENTS_ENABLED: undefined },
      { ...ENABLED_ENV, NESTEGG_PUBLIC_DEMO: "1" },
      { ...ENABLED_ENV, STRIPE_WEBHOOK_SECRET: undefined },
    ]) {
      expect(() =>
        verifyStripeWebhook({
          rawBody: eventBody,
          signatureHeader: sign(eventBody),
          env,
          nowSeconds: NOW,
        }),
      ).toThrowError(expect.objectContaining({ code: "stripe_not_configured" }));
    }
  });

  it("rejects signed payloads that are not well-shaped events", () => {
    for (const body of ["not json", "[]", JSON.stringify({ id: "x" }),
      JSON.stringify({ id: "evt_1", type: "checkout.session.completed", created: NOW, livemode: false, data: {} })]) {
      expect(() =>
        verifyStripeWebhook({
          rawBody: body,
          signatureHeader: sign(body),
          env: ENABLED_ENV,
          nowSeconds: NOW,
        }),
      ).toThrowError(expect.objectContaining({ code: "invalid_webhook_event" }));
    }
  });
});
