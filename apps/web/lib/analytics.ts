/**
 * Privacy-first product analytics: aggregate counts only, nothing personal.
 *
 * Rules enforced here, not just documented:
 *   - Event names come from a fixed allowlist; anything else is dropped.
 *   - Properties come from a per-event allowlist of coarse enumerated values
 *     (city, listing type, price/result buckets…). There is deliberately no
 *     property for ids, suburbs, search text, URLs, referrers, user agents,
 *     IP addresses or anything free-text, so PII/contact details cannot be
 *     recorded or sent even if a caller (or a forged request body) tries:
 *     unknown keys or non-enumerated values reject the whole event.
 *   - Consent gate: nothing is recorded or sent unless consent is granted.
 *     Consent may be a function, re-checked on every event so revoking it
 *     stops collection immediately. No consent option = off.
 *   - Time is bucketed to the UTC day. No precise timestamps, no session or
 *     user identifiers, so events cannot be stitched into a person's trail.
 *   - Storage is an in-memory aggregate (counts per day/event/properties).
 *     An optional sink forwards the same minimal payload; a sink URL must be
 *     https with no credentials/query, and sink failures never break the
 *     product flow or lose the local aggregate.
 *
 * This module is environment-agnostic (no Node imports) so it can run in a
 * route handler or, with an injected consent check, in the browser.
 */

/** Coarse enumerated property values — the only values analytics can hold. */
export const ANALYTICS_PROPERTY_VALUES = {
  page: ["home", "search", "listing", "wanted", "heatmap", "compare", "shortlist", "post", "operator", "trust"],
  city: ["melbourne", "sydney", "brisbane", "perth", "adelaide"],
  listingType: ["room", "sublet", "lease_transfer", "studio", "whole_property", "homestay"],
  sourceKind: ["direct", "consented_relay", "partner_feed", "operator", "research"],
  priceBand: ["under_200", "200_299", "300_399", "400_plus"],
  resultCountBucket: ["0", "1_5", "6_20", "21_plus"],
  promotionWeeksBucket: ["1", "2_4", "5_12"],
  deviceClass: ["mobile", "tablet", "desktop"],
  referrerKind: ["direct", "search", "social", "other"],
} as const;

export type AnalyticsProperty = keyof typeof ANALYTICS_PROPERTY_VALUES;
export type AnalyticsProperties = Partial<{
  [K in AnalyticsProperty]: (typeof ANALYTICS_PROPERTY_VALUES)[K][number];
}>;

/** Allowlisted events and the only properties each may carry. */
export const ANALYTICS_EVENTS = {
  page_viewed: ["page", "deviceClass", "referrerKind"],
  search_submitted: ["city", "listingType", "priceBand", "resultCountBucket"],
  listing_viewed: ["city", "listingType", "priceBand", "sourceKind"],
  listing_source_clicked: ["city", "listingType", "sourceKind"],
  shortlist_added: ["city", "listingType"],
  compare_added: ["city", "listingType"],
  wanted_posted: ["city", "listingType"],
  enquiry_started: ["city", "listingType", "sourceKind"],
  heatmap_viewed: ["city"],
  promotion_checkout_started: ["city", "promotionWeeksBucket"],
  promotion_checkout_completed: ["city", "promotionWeeksBucket"],
} as const satisfies Record<string, readonly AnalyticsProperty[]>;

export type AnalyticsEventName = keyof typeof ANALYTICS_EVENTS;

export interface AnalyticsEventInput {
  event: AnalyticsEventName;
  properties?: AnalyticsProperties;
}

/** The exact payload an optional sink receives — nothing more exists. */
export interface AnalyticsSinkPayload {
  event: AnalyticsEventName;
  properties: AnalyticsProperties;
  /** UTC day bucket (YYYY-MM-DD), never a precise timestamp. */
  day: string;
}

export type AnalyticsValidation =
  | { ok: true; event: AnalyticsEventName; properties: AnalyticsProperties }
  | { ok: false; errors: string[] };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate untrusted input (e.g. a request body) against the allowlists.
 * Error codes only — rejected keys/values are never echoed back, so a
 * payload containing personal details cannot leak into logs via errors.
 */
export function validateAnalyticsEvent(input: unknown): AnalyticsValidation {
  if (!isPlainObject(input)) return { ok: false, errors: ["event_not_an_object"] };
  const errors: string[] = [];
  for (const key of Object.keys(input))
    if (key !== "event" && key !== "properties") errors.push("unexpected_field");

  const event = input.event;
  if (typeof event !== "string" || !(event in ANALYTICS_EVENTS)) {
    errors.push("unknown_event");
    return { ok: false, errors };
  }
  const eventName = event as AnalyticsEventName;
  const allowed: readonly AnalyticsProperty[] = ANALYTICS_EVENTS[eventName];

  const rawProperties = input.properties ?? {};
  if (!isPlainObject(rawProperties)) return { ok: false, errors: [...errors, "properties_not_an_object"] };

  const properties: AnalyticsProperties = {};
  for (const [key, value] of Object.entries(rawProperties)) {
    if (!(allowed as readonly string[]).includes(key)) {
      errors.push("property_not_allowed_for_event");
      continue;
    }
    const property = key as AnalyticsProperty;
    const values: readonly string[] = ANALYTICS_PROPERTY_VALUES[property];
    if (typeof value !== "string" || !values.includes(value)) {
      errors.push("property_value_not_allowed");
      continue;
    }
    (properties as Record<string, string>)[property] = value;
  }
  if (errors.length > 0) return { ok: false, errors: [...new Set(errors)] };
  return { ok: true, event: eventName, properties };
}

/** Minimal fetch shape so tests inject a fake and never touch the network. */
export type AnalyticsFetch = (
  url: string,
  init: {
    method: "POST";
    headers: Record<string, string>;
    body: string;
    redirect?: "error";
  },
) => Promise<{ ok: boolean; status: number }>;

export interface AnalyticsOptions {
  /**
   * Consent gate. Omit or pass false to collect nothing. A function is
   * re-evaluated per event; if it throws, consent is treated as refused.
   */
  consent?: boolean | (() => boolean);
  /** Optional sink receiving the minimal payload (injectable for tests). */
  sink?: (payload: AnalyticsSinkPayload) => Promise<void> | void;
  /** Alternative to `sink`: POST the payload as JSON to this https URL. */
  sinkUrl?: string;
  /** Bearer token for `sinkUrl`, sent as a header, never in the URL. */
  sinkToken?: string;
  fetchFn?: AnalyticsFetch;
  /** Injectable clock; only its UTC day is ever used. */
  now?: () => Date;
  /** Bound on distinct aggregate rows kept in memory (default 5000). */
  maxAggregateKeys?: number;
}

export interface TrackResult {
  recorded: boolean;
  reason?: "consent_not_granted" | "invalid_event" | "aggregate_full" | "invalid_clock";
  /** Present only when a sink is configured and the event was recorded. */
  sinkDelivered?: boolean;
}

export interface AnalyticsAggregateEntry {
  day: string;
  event: AnalyticsEventName;
  properties: AnalyticsProperties;
  count: number;
}

export interface Analytics {
  track(input: AnalyticsEventInput | unknown): Promise<TrackResult>;
  snapshot(): { total: number; entries: AnalyticsAggregateEntry[] };
  reset(): void;
}

function validateSinkUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Analytics sinkUrl must be a valid https URL.");
  }
  if (url.protocol !== "https:")
    throw new Error("Analytics sinkUrl must be https; refusing to send analytics in clear text.");
  if (url.username || url.password || url.search || url.hash)
    throw new Error("Analytics sinkUrl must not contain credentials, query or fragment.");
  return url.toString();
}

export function createAnalytics(options: AnalyticsOptions = {}): Analytics {
  if (options.sink && options.sinkUrl)
    throw new Error("Configure either analytics sink or sinkUrl, not both.");
  if (options.sinkToken && !options.sinkUrl)
    throw new Error("Analytics sinkToken requires sinkUrl.");
  const sinkUrl = options.sinkUrl ? validateSinkUrl(options.sinkUrl) : undefined;
  const maxKeys = options.maxAggregateKeys ?? 5000;
  if (!Number.isInteger(maxKeys) || maxKeys < 1)
    throw new Error("Analytics maxAggregateKeys must be a positive integer.");
  const now = options.now ?? (() => new Date());
  const fetchFn: AnalyticsFetch =
    options.fetchFn ?? ((url, init) => fetch(url, init));

  const aggregate = new Map<string, AnalyticsAggregateEntry>();

  function consentGranted(): boolean {
    try {
      return typeof options.consent === "function"
        ? options.consent() === true
        : options.consent === true;
    } catch {
      return false; // a broken consent check must fail closed
    }
  }

  async function deliver(payload: AnalyticsSinkPayload): Promise<boolean> {
    try {
      if (options.sink) {
        await options.sink(payload);
        return true;
      }
      if (sinkUrl) {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (options.sinkToken) headers.Authorization = `Bearer ${options.sinkToken}`;
        const response = await fetchFn(sinkUrl, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
          redirect: "error",
        });
        return response.ok;
      }
      return true;
    } catch {
      return false; // analytics must never break the product flow
    }
  }

  return {
    async track(input) {
      if (!consentGranted()) return { recorded: false, reason: "consent_not_granted" };
      const validated = validateAnalyticsEvent(input);
      if (!validated.ok) return { recorded: false, reason: "invalid_event" };

      const instant = now();
      if (!(instant instanceof Date) || Number.isNaN(instant.getTime()))
        return { recorded: false, reason: "invalid_clock" };
      const day = instant.toISOString().slice(0, 10);

      const properties = { ...validated.properties };
      const key = `${day}|${validated.event}|${JSON.stringify(
        Object.entries(properties).sort(([a], [b]) => a.localeCompare(b)),
      )}`;
      const existing = aggregate.get(key);
      if (existing) {
        existing.count += 1;
      } else if (aggregate.size >= maxKeys) {
        return { recorded: false, reason: "aggregate_full" };
      } else {
        aggregate.set(key, { day, event: validated.event, properties, count: 1 });
      }

      if (!options.sink && !sinkUrl) return { recorded: true };
      const sinkDelivered = await deliver({ event: validated.event, properties: { ...properties }, day });
      return { recorded: true, sinkDelivered };
    },

    snapshot() {
      const entries = [...aggregate.values()]
        .map((entry) => ({ ...entry, properties: { ...entry.properties } }))
        .sort(
          (a, b) =>
            a.day.localeCompare(b.day) ||
            a.event.localeCompare(b.event) ||
            JSON.stringify(a.properties).localeCompare(JSON.stringify(b.properties)),
        );
      return { total: entries.reduce((sum, entry) => sum + entry.count, 0), entries };
    },

    reset() {
      aggregate.clear();
    },
  };
}
