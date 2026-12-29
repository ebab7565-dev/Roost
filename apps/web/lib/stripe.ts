/**
 * Stripe checkout + webhook verification, with no Stripe SDK dependency.
 *
 * Fail-closed by design: every operation refuses unless ALL of these hold —
 *   1. ROOST_PAYMENTS_ENABLED=1,
 *   2. STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET are present and shaped
 *      like real Stripe secrets (a publishable key is rejected), and
 *   3. the app is not in public-demo or staging mode (research catalogue).
 * Monetisation is built but switched off; this module must never become a
 * way to charge from the demo. Secrets are never logged or put in errors.
 *
 * Checkout uses one fixed endpoint (no injectable base URL, so the secret
 * can only ever be sent to Stripe) with an injectable fetch for tests.
 * Callers must supply a stable idempotency key: reuse the same key with the
 * same parameters when retrying one purchase, use a new key for a new one.
 *
 * Webhooks verify Stripe's `t=…,v1=…` HMAC-SHA256 signature over the exact
 * raw body with a timing-safe comparison and a timestamp tolerance, then
 * parse and shape-check the event. Route handlers must pass the raw,
 * unparsed request body — re-serialised JSON will not verify.
 *
 * Server-only: never import this from client components.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { isResearchCatalogueMode, type EnvMap } from "./env";

const CHECKOUT_SESSIONS_URL = "https://api.stripe.com/v1/checkout/sessions";
const SECRET_KEY_PATTERN = /^(?:sk|rk)_(test|live)_[A-Za-z0-9]{8,}$/;
const WEBHOOK_SECRET_PATTERN = /^whsec_[A-Za-z0-9]{8,}$/;

export type StripeConfigReason =
  | "payments_disabled"
  | "demo_or_staging_mode"
  | "missing_or_invalid_secret_key"
  | "missing_or_invalid_webhook_secret";

export interface StripeConfigState {
  enabled: boolean;
  /** Why Stripe is off (empty when enabled). Names/codes only, never values. */
  reasons: StripeConfigReason[];
}

export type StripeErrorCode =
  | "stripe_not_configured"
  | "invalid_checkout_input"
  | "stripe_api_error"
  | "stripe_network_error"
  | "invalid_stripe_response"
  | "invalid_webhook_signature"
  | "stale_webhook_timestamp"
  | "invalid_webhook_event";

export class StripeError extends Error {
  readonly code: StripeErrorCode;
  readonly status?: number;
  readonly reasons?: StripeConfigReason[];

  constructor(
    code: StripeErrorCode,
    message: string,
    options: { status?: number; reasons?: StripeConfigReason[] } = {},
  ) {
    super(message);
    this.name = "StripeError";
    this.code = code;
    this.status = options.status;
    this.reasons = options.reasons;
  }
}

interface ResolvedConfig {
  state: StripeConfigState;
  secretKey?: string;
  webhookSecret?: string;
  mode?: "test" | "live";
}

function resolveConfig(env: EnvMap): ResolvedConfig {
  const reasons: StripeConfigReason[] = [];
  if (env.ROOST_PAYMENTS_ENABLED !== "1") reasons.push("payments_disabled");
  if (isResearchCatalogueMode(env)) reasons.push("demo_or_staging_mode");

  const secretKey = env.STRIPE_SECRET_KEY?.trim();
  const secretMatch = secretKey ? SECRET_KEY_PATTERN.exec(secretKey) : null;
  if (!secretMatch) reasons.push("missing_or_invalid_secret_key");

  const webhookSecret = env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret || !WEBHOOK_SECRET_PATTERN.test(webhookSecret))
    reasons.push("missing_or_invalid_webhook_secret");

  const enabled = reasons.length === 0;
  return {
    state: { enabled, reasons },
    // Only hand secrets to callers inside this module when fully enabled.
    secretKey: enabled ? secretKey : undefined,
    webhookSecret: enabled ? webhookSecret : undefined,
    mode: enabled ? (secretMatch?.[1] as "test" | "live") : undefined,
  };
}

/** Whether Stripe may be used at all. Safe to expose in a status route. */
export function stripeConfigState(env: EnvMap = process.env): StripeConfigState {
  return resolveConfig(env).state;
}

function requireConfig(env: EnvMap): Required<Omit<ResolvedConfig, "state">> {
  const config = resolveConfig(env);
  if (!config.state.enabled || !config.secretKey || !config.webhookSecret || !config.mode)
    throw new StripeError(
      "stripe_not_configured",
      `Stripe is disabled (${config.state.reasons.join(", ")}). Refusing to proceed.`,
      { reasons: config.state.reasons },
    );
  return { secretKey: config.secretKey, webhookSecret: config.webhookSecret, mode: config.mode };
}

/** Minimal fetch shape so tests inject a fake and never touch the network. */
export type StripeFetch = (
  url: string,
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
    signal?: AbortSignal;
    redirect?: "error";
  },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

const defaultFetch: StripeFetch = (url, init) => fetch(url, init);

export interface CreateCheckoutSessionInput {
  /** Unit price in cents (AUD). Roost's promoted listing is 999/week. */
  amountCents: number;
  /** Units being bought, e.g. promotion weeks (1–12). */
  quantity: number;
  productName: string;
  successUrl: string;
  cancelUrl: string;
  /**
   * Stable key for this purchase attempt. Retries of the same purchase must
   * reuse it (with identical parameters); a new purchase needs a new key.
   */
  idempotencyKey: string;
  /** Opaque internal reference (e.g. promotion id). Never contact details. */
  clientReferenceId?: string;
  /**
   * Opaque internal ids only (listing_id, promotion_id, weeks…). Keys or
   * values that look like contact details are rejected: Stripe metadata is
   * not a place for personal information.
   */
  metadata?: Record<string, string>;
}

export interface CheckoutSession {
  id: string;
  /** Hosted Stripe checkout URL to redirect the payer to. */
  url: string;
  status?: "open" | "complete" | "expired";
  expiresAt?: string;
}

function invalidInput(detail: string): StripeError {
  return new StripeError("invalid_checkout_input", `Invalid checkout input: ${detail}.`);
}

function validateReturnUrl(raw: string, field: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw invalidInput(`${field} must be a valid URL`);
  }
  const localDev =
    url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  if (url.protocol !== "https:" && !localDev)
    throw invalidInput(`${field} must be https (http only for localhost)`);
  if (url.username || url.password) throw invalidInput(`${field} must not contain credentials`);
  return url.toString();
}

const CONTACT_KEY_PATTERN = /(email|phone|mobile|name|address|contact)/;
const EMAIL_VALUE_PATTERN = /[^\s@]+@[^\s@]+\.[^\s@]+/;

function hasControlChars(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

function validateCheckoutInput(input: CreateCheckoutSessionInput): void {
  if (!Number.isInteger(input.amountCents) || input.amountCents < 50 || input.amountCents > 1_000_000)
    throw invalidInput("amountCents must be an integer between 50 and 1000000");
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 12)
    throw invalidInput("quantity must be an integer between 1 and 12");
  const name = input.productName?.trim() ?? "";
  if (name.length < 1 || name.length > 120 || hasControlChars(name))
    throw invalidInput("productName must be 1–120 printable characters");
  if (!/^[A-Za-z0-9_-]{8,255}$/.test(input.idempotencyKey ?? ""))
    throw invalidInput("idempotencyKey must be 8–255 characters of [A-Za-z0-9_-]");
  if (
    input.clientReferenceId !== undefined &&
    !/^[A-Za-z0-9_-]{1,200}$/.test(input.clientReferenceId)
  )
    throw invalidInput("clientReferenceId must be an opaque id of [A-Za-z0-9_-]");
  const metadata = input.metadata ?? {};
  const entries = Object.entries(metadata);
  if (entries.length > 10) throw invalidInput("metadata is limited to 10 entries");
  for (const [key, value] of entries) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(key) || CONTACT_KEY_PATTERN.test(key))
      throw invalidInput("metadata keys must be opaque snake_case ids, never contact fields");
    if (typeof value !== "string" || value.length < 1 || value.length > 200 ||
        hasControlChars(value) || EMAIL_VALUE_PATTERN.test(value))
      throw invalidInput("metadata values must be short opaque strings, never contact details");
  }
}

/**
 * Create a one-off (mode=payment, no auto-renew) AUD checkout session.
 * Throws StripeError; on `stripe_not_configured` no request was made.
 */
export async function createCheckoutSession(
  input: CreateCheckoutSessionInput,
  options: { env?: EnvMap; fetchFn?: StripeFetch; timeoutMs?: number } = {},
): Promise<CheckoutSession> {
  const config = requireConfig(options.env ?? process.env);
  validateCheckoutInput(input);
  const successUrl = validateReturnUrl(input.successUrl, "successUrl");
  const cancelUrl = validateReturnUrl(input.cancelUrl, "cancelUrl");

  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("success_url", successUrl);
  form.set("cancel_url", cancelUrl);
  if (input.clientReferenceId) form.set("client_reference_id", input.clientReferenceId);
  form.set("line_items[0][quantity]", String(input.quantity));
  form.set("line_items[0][price_data][currency]", "aud");
  form.set("line_items[0][price_data][unit_amount]", String(input.amountCents));
  form.set("line_items[0][price_data][product_data][name]", input.productName.trim());
  for (const [key, value] of Object.entries(input.metadata ?? {}))
    form.set(`metadata[${key}]`, value);

  const fetchFn = options.fetchFn ?? defaultFetch;
  const timeoutMs = options.timeoutMs ?? 15_000;
  let response: Awaited<ReturnType<StripeFetch>>;
  try {
    response = await fetchFn(CHECKOUT_SESSIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: form.toString(),
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    });
  } catch {
    // Deliberately drop the underlying error: it may embed request details.
    throw new StripeError("stripe_network_error", "Stripe checkout request failed to complete.");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(await response.text());
  } catch {
    throw new StripeError("invalid_stripe_response", "Stripe returned a non-JSON response.", {
      status: response.status,
    });
  }

  if (!response.ok) {
    // Surface only Stripe's machine-readable code/type, never its message.
    const error =
      payload && typeof payload === "object" && "error" in payload
        ? (payload as { error?: unknown }).error
        : undefined;
    const code =
      error && typeof error === "object" && "code" in error &&
      typeof (error as { code?: unknown }).code === "string" &&
      /^[a-z0-9_]{1,64}$/.test((error as { code: string }).code)
        ? (error as { code: string }).code
        : "unknown";
    throw new StripeError("stripe_api_error", `Stripe rejected the checkout session (${code}).`, {
      status: response.status,
    });
  }

  const session = (payload ?? {}) as Record<string, unknown>;
  const id = typeof session.id === "string" ? session.id : "";
  const idMatch = /^cs_(test|live)_[A-Za-z0-9]+$/.exec(id);
  if (!idMatch || idMatch[1] !== config.mode)
    throw new StripeError("invalid_stripe_response", "Stripe returned an unexpected session id.", {
      status: response.status,
    });
  let checkoutUrl: URL;
  try {
    checkoutUrl = new URL(typeof session.url === "string" ? session.url : "");
  } catch {
    throw new StripeError("invalid_stripe_response", "Stripe returned no checkout URL.", {
      status: response.status,
    });
  }
  if (checkoutUrl.protocol !== "https:" || checkoutUrl.hostname !== "checkout.stripe.com")
    throw new StripeError("invalid_stripe_response", "Stripe returned an unexpected checkout URL.", {
      status: response.status,
    });

  const status =
    session.status === "open" || session.status === "complete" || session.status === "expired"
      ? session.status
      : undefined;
  const expiresAt =
    typeof session.expires_at === "number" && Number.isFinite(session.expires_at)
      ? new Date(session.expires_at * 1000).toISOString()
      : undefined;
  return { id, url: checkoutUrl.toString(), status, expiresAt };
}

export interface StripeWebhookEvent {
  id: string;
  type: string;
  /** Unix seconds, as sent by Stripe. */
  created: number;
  livemode: boolean;
  data: { object: Record<string, unknown> };
  /** The full parsed event, for fields beyond the checked shape. */
  raw: Record<string, unknown>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Verify a Stripe webhook signature and parse the event.
 *
 * `rawBody` must be the exact bytes received (string or Uint8Array).
 * `signatureHeader` is the `Stripe-Signature` header value. Multiple `v1`
 * signatures (secret rotation) are accepted if any matches; every candidate
 * is compared with timingSafeEqual. Timestamps outside `toleranceSeconds`
 * (default 300, Stripe's recommendation) are rejected to block replays.
 * Also fail-closed: with payments disabled or in demo/staging, even a
 * correctly signed event is refused.
 */
export function verifyStripeWebhook(input: {
  rawBody: string | Uint8Array;
  signatureHeader: string | null | undefined;
  env?: EnvMap;
  toleranceSeconds?: number;
  /** Injectable clock, unix seconds. Defaults to now. */
  nowSeconds?: number;
}): StripeWebhookEvent {
  const config = requireConfig(input.env ?? process.env);

  const tolerance = input.toleranceSeconds ?? 300;
  if (!Number.isInteger(tolerance) || tolerance < 0 || tolerance > 900)
    throw new StripeError("invalid_webhook_signature", "Invalid webhook tolerance.");

  const header = input.signatureHeader?.trim() ?? "";
  let timestampRaw: string | undefined;
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === "t") {
      if (timestampRaw !== undefined)
        throw new StripeError("invalid_webhook_signature", "Duplicate webhook timestamp.");
      timestampRaw = value;
    } else if (key === "v1") {
      signatures.push(value);
    }
    // Other schemes (v0) are ignored, as Stripe's own libraries do.
  }
  if (!timestampRaw || !/^\d{1,12}$/.test(timestampRaw) || signatures.length === 0)
    throw new StripeError("invalid_webhook_signature", "Malformed Stripe-Signature header.");

  const timestamp = Number(timestampRaw);
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > tolerance)
    throw new StripeError("stale_webhook_timestamp", "Webhook timestamp is outside tolerance.");

  const bodyBytes =
    typeof input.rawBody === "string" ? Buffer.from(input.rawBody, "utf8") : Buffer.from(input.rawBody);
  const expected = createHmac("sha256", config.webhookSecret)
    .update(`${timestampRaw}.`, "utf8")
    .update(bodyBytes)
    .digest();

  let matched = false;
  for (const signature of signatures) {
    if (!/^[0-9a-fA-F]{64}$/.test(signature)) continue;
    const candidate = Buffer.from(signature, "hex");
    if (candidate.length === expected.length && timingSafeEqual(candidate, expected))
      matched = true; // no early exit: compare every candidate
  }
  if (!matched)
    throw new StripeError("invalid_webhook_signature", "Webhook signature verification failed.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyBytes.toString("utf8"));
  } catch {
    throw new StripeError("invalid_webhook_event", "Webhook body is not valid JSON.");
  }
  if (!isPlainObject(parsed))
    throw new StripeError("invalid_webhook_event", "Webhook event is not an object.");
  const { id, type, created, livemode, data } = parsed;
  if (
    typeof id !== "string" || !/^evt_[A-Za-z0-9]+$/.test(id) ||
    typeof type !== "string" || !/^[a-z][a-z0-9_.]{2,99}$/.test(type) ||
    typeof created !== "number" || !Number.isInteger(created) || created <= 0 ||
    typeof livemode !== "boolean" ||
    !isPlainObject(data) || !isPlainObject(data.object)
  )
    throw new StripeError("invalid_webhook_event", "Webhook event has an unexpected shape.");

  return { id, type, created, livemode, data: { object: data.object }, raw: parsed };
}
