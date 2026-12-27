/**
 * API-level integration tests through the real Next.js route handlers.
 *
 * Playwright was deliberately NOT added: its browser download is ~150 MB+,
 * CI (.github/workflows/ci.yml, Eb's file) has no browser-install step, and
 * the flows that matter (post -> moderate -> search, private capture cannot
 * publish, wanted moderation, enquiry scrub/rate-limit, shortlist/compare
 * logic) are all exercised here against the same handlers the UI calls.
 * Rendering is verified separately with scripts/screenshots.mjs (system
 * Chrome over CDP, zero dependencies) — see docs/runbook.md.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { COMPARE_CAP, toggleId } from "@nestegg/core";
import { POST as postListing, GET as getListings } from "../app/api/listings/route";
import { POST as postModeration, GET as getModeration } from "../app/api/moderation/route";
import { POST as postCapture } from "../app/api/capture/route";
import { POST as postWanted, GET as getWanted } from "../app/api/wanted/route";
import { POST as postEnquiry } from "../app/api/enquiries/route";
import { POST as postReport } from "../app/api/report/route";
import { MemoryRepository, setRepository } from "./store";

const listing = {
  title: "Sunny room near Clayton station", suburb: "Clayton", campusSlug: "monash-clayton",
  type: "room", rentPerWeek: 250, billsIncluded: false, estimatedBillsPerWeek: 30, bond: 1000,
  availableFrom: "2027-02-01", leaseWeeks: 26, bedrooms: 4, bathrooms: 2, householdCount: 3,
  ageRange: "19–23", genderSplit: "M+F", consentStatus: "not_required",
  rightToListDeclared: true, description: "Quiet share house near the 601 bus.",
};
function req(path: string, body?: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`http://localhost${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
async function json(res: Response): Promise<Record<string, never>> {
  return res.json() as Promise<Record<string, never>>;
}

beforeEach(() => {
  setRepository(new MemoryRepository());
  process.env.NESTEGG_ALLOW_DEV_MODERATION = "1";
  delete process.env.NESTEGG_PRODUCTION_MODE;
});
afterEach(() => { delete process.env.NESTEGG_ALLOW_DEV_MODERATION; });

describe("integration: post -> moderate -> search", () => {
  it("listing is held, then searchable after approval, payload allowlisted", async () => {
    const submit = await postListing(req("/api/listings",
      { listing, posterContact: "poster@example.com" }, { "x-forwarded-for": "10.0.0.1" }));
    expect(submit.status).toBe(201);
    const submitted = await json(submit) as unknown as { listing: { id: string; ptBasis: string } };
    const id = submitted.listing.id;
    expect(submitted.listing.ptBasis).toBe("estimate_fixture_timetable");

    let search = await json(await getListings(req("/api/listings?campus=monash-clayton"))) as unknown as { listings: { id: string }[] };
    expect(search.listings).toEqual([]); // held for moderation

    const queue = await json(await getModeration()) as unknown as { pending: { id: string }[] };
    expect(queue.pending.map(l => l.id)).toEqual([id]);

    const approve = await postModeration(req("/api/moderation", { id, action: "approve" }));
    expect(approve.status).toBe(200);

    search = await json(await getListings(req("/api/listings?campus=monash-clayton&q=clayton"))) as unknown as { listings: { id: string }[] };
    expect(search.listings.map(l => l.id)).toEqual([id]);
    expect(JSON.stringify(search)).not.toContain("poster@example.com");
  });

  it("moderation route is 403 without the dev flag", async () => {
    delete process.env.NESTEGG_ALLOW_DEV_MODERATION;
    expect((await getModeration()).status).toBe(403);
    expect((await postModeration(req("/api/moderation", { id: "x", action: "approve" }))).status).toBe(403);
  });
});

describe("integration: private capture cannot publish", () => {
  it("capture stays private until rights confirmation + moderation", async () => {
    const preview = await json(await postCapture(req("/api/capture",
      { action: "preview", text: "Room in Clayton $250/week bills included" }))) as unknown as { rightsStatus: string };
    expect(preview.rightsStatus).toBe("private_capture");

    const save = await postCapture(req("/api/capture",
      { action: "save", attestedOwnText: true, listing }, { "x-forwarded-for": "10.0.0.2" }));
    expect(save.status).toBe(201);
    const saved = await json(save) as unknown as { listing: { id: string; status: string } };
    expect(saved.listing.status).toBe("private");

    // Direct moderation approval of a private capture must fail.
    const approvePrivate = await postModeration(req("/api/moderation",
      { id: saved.listing.id, action: "approve" }));
    expect(approvePrivate.status).toBe(422);
    let search = await json(await getListings(req("/api/listings"))) as unknown as { listings: { id: string }[] };
    expect(search.listings).toEqual([]);

    const confirm = await postCapture(req("/api/capture",
      { action: "confirm_rights", id: saved.listing.id, declared: true }));
    expect(confirm.status).toBe(200);
    search = await json(await getListings(req("/api/listings"))) as unknown as { listings: { id: string }[] };
    expect(search.listings).toEqual([]); // in queue, still not public

    expect((await postModeration(req("/api/moderation",
      { id: saved.listing.id, action: "approve" }))).status).toBe(200);
    search = await json(await getListings(req("/api/listings"))) as unknown as { listings: { id: string }[] };
    expect(search.listings.map(l => l.id)).toEqual([saved.listing.id]);
  });
});

describe("integration: wanted board moderation + reports", () => {
  it("wanted held -> approved -> listed -> 3 reports demote", async () => {
    const post = await postWanted(req("/api/wanted", {
      campusSlug: "monash-clayton", suburbs: ["Clayton"], maxTrueCost: 300,
      types: ["room"], notes: "Quiet student, non-smoker.",
    }, { "x-forwarded-for": "10.0.0.3" }));
    expect(post.status).toBe(201);
    const posted = await json(post) as unknown as { wanted: { id: string; status: string } };
    expect(posted.wanted.status).toBe("pending_moderation");

    let board = await json(await getWanted(req("/api/wanted?campus=monash-clayton"))) as unknown as { wanted: { id: string }[] };
    expect(board.wanted).toEqual([]); // held

    const queue = await json(await getModeration()) as unknown as { wantedPending: { id: string }[] };
    expect(queue.wantedPending.map(w => w.id)).toEqual([posted.wanted.id]);

    expect((await postModeration(req("/api/moderation",
      { id: posted.wanted.id, action: "approve", targetType: "wanted" }))).status).toBe(200);
    board = await json(await getWanted(req("/api/wanted?campus=monash-clayton"))) as unknown as { wanted: { id: string }[] };
    expect(board.wanted.map(w => w.id)).toEqual([posted.wanted.id]);

    for (const ip of ["10.0.1.1", "10.0.1.2", "10.0.1.3"])
      expect((await postReport(req("/api/report",
        { id: posted.wanted.id, targetType: "wanted", reason: "spam" },
        { "x-forwarded-for": ip }))).status).toBe(200);
    board = await json(await getWanted(req("/api/wanted?campus=monash-clayton"))) as unknown as { wanted: { id: string }[] };
    expect(board.wanted).toEqual([]); // demoted pending review
  });

  it("wanted with contact details is rejected at the API", async () => {
    const post = await postWanted(req("/api/wanted", {
      campusSlug: "monash-clayton", suburbs: ["Clayton"], maxTrueCost: 300,
      types: ["room"], notes: "call me 0412 345 678",
    }, { "x-forwarded-for": "10.0.0.4" }));
    expect(post.status).toBe(422);
    const body = await json(post) as unknown as { errors: string[] };
    expect(body.errors).toContain("contact_details_not_allowed_use_relay");
  });
});

describe("integration: enquiry scrub + rate limit, shortlist/compare logic", () => {
  it("enquiry scrubbed, per-listing limit enforced at API", async () => {
    const submit = await postListing(req("/api/listings",
      { listing, posterContact: "poster@example.com" }, { "x-forwarded-for": "10.0.0.5" }));
    const { listing: created } = await json(submit) as unknown as { listing: { id: string } };
    await postModeration(req("/api/moderation", { id: created.id, action: "approve" }));

    const first = await postEnquiry(req("/api/enquiries", {
      id: created.id, message: "Hi, text me on 0412 345 678 about February",
      replyTo: "student@example.com",
    }, { "x-forwarded-for": "10.0.0.6" }));
    expect(first.status).toBe(201);
    const firstBody = await json(first) as unknown as { scrubbed: boolean; note: string };
    expect(firstBody.scrubbed).toBe(true);
    expect(firstBody.note).toContain("removed");

    let lastStatus = 0;
    for (let i = 0; i < 6; i++) {
      lastStatus = (await postEnquiry(req("/api/enquiries", {
        id: created.id, message: "Another enquiry about this room please",
        replyTo: "student@example.com",
      }, { "x-forwarded-for": "10.0.0.6" }))).status;
    }
    expect(lastStatus).toBe(422); // per listing+key limit (5/hour)
  });

  it("shortlist toggle + compare cap (logic the UI persists to localStorage)", () => {
    let shortlist: string[] = [];
    shortlist = toggleId(shortlist, "a");
    shortlist = toggleId(shortlist, "b");
    shortlist = toggleId(shortlist, "a");
    expect(shortlist).toEqual(["b"]);
    let compare: string[] = [];
    for (const id of ["1", "2", "3", "4", "5"]) compare = toggleId(compare, id, COMPARE_CAP);
    expect(compare).toEqual(["1", "2", "3", "4"]);
    compare = toggleId(compare, "2", COMPARE_CAP);
    compare = toggleId(compare, "5", COMPARE_CAP);
    expect(compare).toEqual(["1", "3", "4", "5"]);
  });
});
