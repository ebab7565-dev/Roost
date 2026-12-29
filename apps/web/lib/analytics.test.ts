import { describe, expect, it, vi } from "vitest";
import {
  createAnalytics,
  validateAnalyticsEvent,
  type AnalyticsFetch,
  type AnalyticsSinkPayload,
} from "./analytics";

const NOW = () => new Date("2027-01-15T23:59:59.000Z");

describe("consent gate", () => {
  it("records nothing by default, without consent, or when consent throws", async () => {
    const sink = vi.fn();
    for (const consent of [undefined, false, () => false, () => { throw new Error("boom"); }] as const) {
      const analytics = createAnalytics({ consent, sink, now: NOW });
      await expect(analytics.track({ event: "page_viewed", properties: { page: "home" } }))
        .resolves.toEqual({ recorded: false, reason: "consent_not_granted" });
      expect(analytics.snapshot()).toEqual({ total: 0, entries: [] });
    }
    expect(sink).not.toHaveBeenCalled();
  });

  it("re-checks consent per event, so revoking stops collection", async () => {
    let granted = true;
    const analytics = createAnalytics({ consent: () => granted, now: NOW });
    await analytics.track({ event: "heatmap_viewed", properties: { city: "melbourne" } });
    granted = false;
    await expect(analytics.track({ event: "heatmap_viewed", properties: { city: "melbourne" } }))
      .resolves.toMatchObject({ recorded: false, reason: "consent_not_granted" });
    expect(analytics.snapshot().total).toBe(1);
  });
});

describe("allowlist validation (no PII, contact details or free text)", () => {
  it("accepts allowlisted events with coarse enumerated properties", () => {
    expect(validateAnalyticsEvent({
      event: "search_submitted",
      properties: { city: "melbourne", listingType: "room", priceBand: "200_299", resultCountBucket: "6_20" },
    })).toEqual({
      ok: true,
      event: "search_submitted",
      properties: { city: "melbourne", listingType: "room", priceBand: "200_299", resultCountBucket: "6_20" },
    });
    expect(validateAnalyticsEvent({ event: "page_viewed" }))
      .toEqual({ ok: true, event: "page_viewed", properties: {} });
  });

  it.each([
    ["unknown event", { event: "user_signed_up", properties: {} }],
    ["email property", { event: "page_viewed", properties: { email: "a@example.com" } }],
    ["phone property", { event: "enquiry_started", properties: { phone: "0412 345 678" } }],
    ["search free text", { event: "search_submitted", properties: { query: "quiet room near Monash" } }],
    ["listing id", { event: "listing_viewed", properties: { listingId: "listing_456" } }],
    ["suburb", { event: "listing_viewed", properties: { suburb: "Clayton" } }],
    ["user id", { event: "page_viewed", properties: { userId: "user_1" } }],
    ["property not allowed for this event", { event: "page_viewed", properties: { city: "melbourne" } }],
    ["free-text value for an allowed property", { event: "heatmap_viewed", properties: { city: "Clayton, call 0412 345 678" } }],
    ["non-string value", { event: "heatmap_viewed", properties: { city: 42 } }],
    ["extra top-level field", { event: "page_viewed", properties: {}, ipAddress: "203.0.113.7" }],
    ["non-object input", "page_viewed"],
    ["array properties", { event: "page_viewed", properties: ["home"] }],
  ])("rejects %s without echoing the rejected content", (_label, input) => {
    const result = validateAnalyticsEvent(input);
    expect(result.ok).toBe(false);
    const serialised = JSON.stringify(result);
    expect(serialised).not.toContain("example.com");
    expect(serialised).not.toContain("0412");
    expect(serialised).not.toContain("Clayton");
    expect(serialised).not.toContain("203.0.113.7");
  });

  it("invalid events are neither aggregated nor sent to the sink", async () => {
    const sink = vi.fn();
    const analytics = createAnalytics({ consent: true, sink, now: NOW });
    await expect(analytics.track({ event: "listing_viewed", properties: { email: "a@example.com" } }))
      .resolves.toEqual({ recorded: false, reason: "invalid_event" });
    expect(analytics.snapshot().total).toBe(0);
    expect(sink).not.toHaveBeenCalled();
  });
});

describe("in-memory aggregate", () => {
  it("counts per UTC day, event and properties; snapshot is a safe copy", async () => {
    let day = new Date("2027-01-15T10:00:00.000Z");
    const analytics = createAnalytics({ consent: true, now: () => day });
    await analytics.track({ event: "listing_viewed", properties: { city: "melbourne", listingType: "room" } });
    await analytics.track({ event: "listing_viewed", properties: { listingType: "room", city: "melbourne" } });
    await analytics.track({ event: "listing_viewed", properties: { city: "sydney", listingType: "room" } });
    day = new Date("2027-01-16T00:00:01.000Z");
    await analytics.track({ event: "listing_viewed", properties: { city: "melbourne", listingType: "room" } });

    const snapshot = analytics.snapshot();
    expect(snapshot.total).toBe(4);
    expect(snapshot.entries).toEqual([
      { day: "2027-01-15", event: "listing_viewed", properties: { city: "melbourne", listingType: "room" }, count: 2 },
      { day: "2027-01-15", event: "listing_viewed", properties: { city: "sydney", listingType: "room" }, count: 1 },
      { day: "2027-01-16", event: "listing_viewed", properties: { city: "melbourne", listingType: "room" }, count: 1 },
    ]);

    snapshot.entries[0]!.count = 999;
    snapshot.entries[0]!.properties.city = "perth";
    expect(analytics.snapshot().entries[0]).toMatchObject({ count: 2, properties: { city: "melbourne" } });

    analytics.reset();
    expect(analytics.snapshot()).toEqual({ total: 0, entries: [] });
  });

  it("bounds memory: new aggregate rows are dropped past the cap, existing still count", async () => {
    const analytics = createAnalytics({ consent: true, now: NOW, maxAggregateKeys: 1 });
    await analytics.track({ event: "heatmap_viewed", properties: { city: "melbourne" } });
    await expect(analytics.track({ event: "heatmap_viewed", properties: { city: "sydney" } }))
      .resolves.toEqual({ recorded: false, reason: "aggregate_full" });
    await expect(analytics.track({ event: "heatmap_viewed", properties: { city: "melbourne" } }))
      .resolves.toEqual({ recorded: true });
    expect(analytics.snapshot().total).toBe(2);
  });
});

describe("optional sink", () => {
  it("sends only event, coarse properties and the day bucket", async () => {
    const payloads: AnalyticsSinkPayload[] = [];
    const analytics = createAnalytics({
      consent: true,
      now: NOW,
      sink: (payload) => { payloads.push(payload); },
    });
    await expect(analytics.track({
      event: "promotion_checkout_started",
      properties: { city: "brisbane", promotionWeeksBucket: "2_4" },
    })).resolves.toEqual({ recorded: true, sinkDelivered: true });
    expect(payloads).toEqual([{
      event: "promotion_checkout_started",
      properties: { city: "brisbane", promotionWeeksBucket: "2_4" },
      day: "2027-01-15",
    }]);
  });

  it("POSTs JSON to an https sink URL with the token as a header", async () => {
    const calls: { url: string; init: Parameters<AnalyticsFetch>[1] }[] = [];
    const fetchFn: AnalyticsFetch = async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 202 };
    };
    const analytics = createAnalytics({
      consent: true,
      now: NOW,
      sinkUrl: "https://analytics.example/ingest",
      sinkToken: "test-token",
      fetchFn,
    });
    await expect(analytics.track({ event: "page_viewed", properties: { page: "search", deviceClass: "mobile" } }))
      .resolves.toEqual({ recorded: true, sinkDelivered: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe("https://analytics.example/ingest");
    expect(calls[0]!.init.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer test-token",
    });
    expect(JSON.parse(calls[0]!.init.body)).toEqual({
      event: "page_viewed",
      properties: { page: "search", deviceClass: "mobile" },
      day: "2027-01-15",
    });
  });

  it.each([
    ["http sink URL", { sinkUrl: "http://analytics.example/ingest" }],
    ["credentialed sink URL", { sinkUrl: "https://user:pass@analytics.example/ingest" }],
    ["query-string sink URL", { sinkUrl: "https://analytics.example/ingest?token=abc" }],
    ["both sink and sinkUrl", { sink: () => undefined, sinkUrl: "https://analytics.example/ingest" }],
    ["token without URL", { sinkToken: "test-token" }],
  ])("refuses to configure %s", (_label, options) => {
    expect(() => createAnalytics({ consent: true, ...options })).toThrow();
  });

  it("sink failures never lose the aggregate or throw into the product flow", async () => {
    const analytics = createAnalytics({
      consent: true,
      now: NOW,
      sink: () => { throw new Error("sink down"); },
    });
    await expect(analytics.track({ event: "wanted_posted", properties: { city: "perth" } }))
      .resolves.toEqual({ recorded: true, sinkDelivered: false });
    expect(analytics.snapshot().total).toBe(1);

    const httpFailing = createAnalytics({
      consent: true,
      now: NOW,
      sinkUrl: "https://analytics.example/ingest",
      fetchFn: async () => ({ ok: false, status: 500 }),
    });
    await expect(httpFailing.track({ event: "wanted_posted", properties: { city: "perth" } }))
      .resolves.toEqual({ recorded: true, sinkDelivered: false });
    expect(httpFailing.snapshot().total).toBe(1);
  });
});
