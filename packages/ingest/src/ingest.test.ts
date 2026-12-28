import { describe, expect, it } from "vitest";
import { parseCsv, parsePastedText, parseReaxml } from "./index";
describe("ingest", () => {
  it("paste preview is private capture", () => {
    const r = parsePastedText("Room in Clayton $250/week bills included furnished");
    expect(r.rightsStatus).toBe("private_capture");
    expect(r.preview.rentPerWeek).toBe(250);
    expect(r.preview.suburb).toBe("Clayton");
  });
  it("csv importer", () => expect(parseCsv("title,suburb\nRoom,Clayton")).toEqual([{title:"Room",suburb:"Clayton"}]));
  it("reaxml stub is honest", () => expect(parseReaxml("<rental/>").ok).toBe(false));
});
import { applyRefresh, dedupeObservations, diffObservation, parseObservationsJson, type Observation } from "./index";
const obs = (over: Partial<Observation> = {}): Observation => ({
  title: "Room in Clayton share house", suburb: "Clayton", type: "room", rentPerWeek: 280,
  sourceName: "Flatmates", sourceUrl: "https://flatmates.com.au/share-house/clayton/123",
  checkedAt: "2026-12-27T00:00:00Z", confidence: "high", summary: "Original summary.", ...over,
});
describe("staging refresh loop", () => {
  it("dedupes by source page and room identity, newest check wins", () => {
    const { kept, duplicates } = dedupeObservations([obs(), obs({ rentPerWeek: 260, checkedAt: "2026-12-28T00:00:00Z" })]);
    expect(kept).toHaveLength(1); expect(kept[0]?.rentPerWeek).toBe(260); expect(duplicates).toHaveLength(1);
  });
  it("logs price and availability changes", () => {
    const changes = diffObservation(obs(), obs({ rentPerWeek: 260, availableFrom: "2027-02-01" }));
    expect(changes.map(c => c.field)).toEqual(expect.arrayContaining(["rentPerWeek", "availableFrom"]));
  });
  it("drops stale observations on refresh", () => {
    const r = applyRefresh([obs({ checkedAt: "2026-11-01T00:00:00Z", sourceUrl: "https://example.com/old" })],
      [obs()], new Date("2026-12-27T00:00:00Z"));
    expect(r.catalogue).toHaveLength(1); expect(r.droppedStale).toBe(1);
  });
  it("rejects observations without https source or with contact details", () => {
    expect(parseObservationsJson(JSON.stringify([obs(), obs({ sourceUrl: "http://x.example" }),
      obs({ summary: "call 0412 345 678", sourceUrl: "https://example.com/a" })]))).toHaveLength(1);
  });
});

import { importPhotos } from "./index";
describe("photo importer", () => {
  it("forces pending moderation and queues for review", () => {
    const r = importPhotos([{ storageKey: "pending-upload/x/room.jpg",
      alt: "Bedroom supplied by poster", rightsBasis: "direct_poster_upload",
      attested: true, moderationStatus: "approved", sortOrder: 0 }]);
    expect(r.ok).toBe(true); expect(r.queue).toBe("photo_moderation");
    expect(r.photos[0]?.moderationStatus).toBe("pending");
    expect(r.photos[0]?.isCover).toBe(true);
  });
  it("accepts any photo host with a rights record, still pending moderation", () => {
    const r = importPhotos([{ storageKey: "https://images.domain.com.au/1.jpg",
      alt: "Listing photo with rights record", rightsBasis: "manual_admin_rights_record",
      licenceRef: "rights-record-1", moderationStatus: "approved", sortOrder: 0 }]);
    expect(r.ok).toBe(true);
    expect(r.photos[0]?.moderationStatus).toBe("pending");
  });
});
