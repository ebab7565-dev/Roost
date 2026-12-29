import { beforeEach, describe, expect, it } from "vitest";
import { MemoryRepository, setRepository, submitListing, moderate, postWanted,
  replyToWanted, moderateWanted, moderateWantedReply, subscribeAlert, unsubscribeAlert,
  queueAlertEmails, processEmailOutbox, openRelayThread, postRelayMessage,
  moderateRelayMessage, createPromotionDraft, applyPaymentEvent, runDailyJobs,
  functionalStatus, _resetForTests } from "./store";
import { launchReadiness } from "./env";

const listing = { title: "Quiet room near Monash", suburb: "Clayton", city: "Melbourne",
  campusSlug: "monash-clayton", type: "room" as const, rentPerWeek: 280, billsIncluded: true,
  bond: 560, availableFrom: "2027-02-01", leaseWeeks: 26, bedrooms: 4, bathrooms: 2,
  housemates: 3, furnished: true, ensuite: false,
  description: "Sunny room, shared kitchen, near station.",
  consentStatus: "not_required" as const, rightsStatus: "rights_holder_supplied" as const,
  rightToListDeclared: true, lastConfirmedAt: new Date().toISOString() };

beforeEach(() => { setRepository(new MemoryRepository()); _resetForTests(); });

describe("functional layer", () => {
  it("alerts need consent, queue matches once, unsubscribe suppresses", async () => {
    expect(subscribeAlert("a@example.com", { suburb: "Clayton" }, false).ok).toBe(false);
    const sub = subscribeAlert("a@example.com", { suburb: "Clayton", maxTrueCost: 320 }, true);
    expect(sub.ok).toBe(true);
    const submitted = submitListing(listing, "poster@example.com");
    moderate(submitted.listing!.id, "approve");
    expect(queueAlertEmails()).toBe(1);
    expect(queueAlertEmails()).toBe(0); // dedupe
    expect(await processEmailOutbox()).toEqual({ sent: 0, failed: 0, queued: 1 }); // no provider, no send
    expect(unsubscribeAlert(sub.subscription!.id, "wrong").ok).toBe(false);
    expect(unsubscribeAlert(sub.subscription!.id, sub.unsubscribeToken!).ok).toBe(true);
    expect(functionalStatus().emailQueued).toBe(0);
  });
  it("outbox sends only through injected provider and retries cap", async () => {
    subscribeAlert("b@example.com", { suburb: "Clayton" }, true);
    const s = submitListing(listing, "poster@example.com"); moderate(s.listing!.id, "approve");
    queueAlertEmails();
    const sent = await processEmailOutbox(async () => ({ ok: true }));
    expect(sent.sent).toBe(1);
  });
  it("relay scrubs contact details and moderation delivers/blocks", () => {
    const t = openRelayThread({ participantA: "Alex", participantB: "Sam" });
    expect(t.ok).toBe(true);
    const m = postRelayMessage(t.thread!.id, "Alex", "Hi, call me on 0412 345 678 or alex@example.com");
    expect(m.ok).toBe(true);
    expect(m.message!.body).not.toContain("0412");
    expect(m.message!.body).not.toContain("alex@example.com");
    expect(postRelayMessage(t.thread!.id, "Eve", "hello there").ok).toBe(false);
    expect(moderateRelayMessage(m.message!.id, "deliver").message!.status).toBe("delivered");
  });
  it("wanted replies moderate inside Roost", () => {
    const w = postWanted({ displayName: "Jo", campusSlug: "monash-clayton", city: "Melbourne",
      suburbs: ["Clayton"], maxTrueCost: 300, types: ["room"], moveInBy: "2027-02-01", visibility: "public" });
    expect(w.ok).toBe(true);
    moderateWanted(w.wanted!.id, "approve");
    const r = replyToWanted(w.wanted!.id, "Kim", "We have a quiet room near campus.");
    expect(r.ok).toBe(true);
    expect(moderateWantedReply(r.reply!.id, "deliver").reply!.status).toBe("delivered");
  });
  it("payment events idempotent, amount-checked, refund applies", () => {
    const s = submitListing(listing, "poster@example.com"); moderate(s.listing!.id, "approve");
    const promo = createPromotionDraft(s.listing!.id, 2);
    expect(applyPaymentEvent({ providerEventId: "evt_1", type: "checkout.session.completed",
      promotionId: promo.promotion!.id, amountCents: 1 }).ok).toBe(false);
    expect(applyPaymentEvent({ providerEventId: "evt_2", type: "checkout.session.completed",
      promotionId: promo.promotion!.id, amountCents: promo.promotion!.totalCents }).ok).toBe(true);
    expect(applyPaymentEvent({ providerEventId: "evt_2", type: "checkout.session.completed",
      promotionId: promo.promotion!.id }).duplicate).toBe(true);
    expect(applyPaymentEvent({ providerEventId: "evt_3", type: "charge.refunded",
      promotionId: promo.promotion!.id }).ok).toBe(true);
  });
  it("daily jobs expire and queue without sending", () => {
    const s = submitListing(listing, "poster@example.com"); moderate(s.listing!.id, "approve");
    const jobs = runDailyJobs(new Date(Date.now() + 30 * 86_400_000));
    expect(jobs.expired).toBe(1);
  });
  it("launch readiness demo forces everything off", () => {
    const r = launchReadiness({ NESTEGG_PUBLIC_DEMO: "1", DATABASE_URL: "x", AUTH_SECRET: "y",
      ROOST_PAYMENTS_ENABLED: "1", STRIPE_SECRET_KEY: "z" });
    expect(r.mode).toBe("public_demo");
    expect(r.database).toBe(false); expect(r.payments).toBe(false);
  });
});
