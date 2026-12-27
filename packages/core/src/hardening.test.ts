import { describe, expect, it } from "vitest";
import {
  CONTACT_SCRUB_PLACEHOLDER, containsContactDetails, scrubContactDetails,
  validateEnquiry, validateWanted,
} from "./index";

describe("contact-detail detection and scrubbing", () => {
  it("detects email, obfuscated email, AU mobile/landline/1300", () => {
    for (const text of [
      "email sam@example.com", "sam at gmail dot com", "sam(at)gmail(dot)com",
      "call 0412 345 678", "call 0412345678", "+61 412 345 678",
      "ring (03) 9123 4567", "ring 03 9123 4567", "call 1300 123 456",
    ]) expect(containsContactDetails(text), text).toBe(true);
  });
  it("does not flag ordinary listing text, prices or dates", () => {
    for (const text of [
      "Room $250/week, bond $1000, available 2027-02-01",
      "5 min walk to Monash, 601 bus every 4 minutes",
      "Household of 3, ages 19-23, lease 26 weeks",
      "Meet at Clayton station at 10am on Saturday",
    ]) expect(containsContactDetails(text), text).toBe(false);
  });
  it("scrubs every occurrence and reports that it did", () => {
    const r = scrubContactDetails("Text 0412 345 678 or sam@example.com, not 0498 765 432");
    expect(r.scrubbed).toBe(true);
    expect(r.text).not.toContain("0412");
    expect(r.text).not.toContain("sam@example.com");
    expect(r.text).not.toContain("0498");
    expect(r.text).toContain(CONTACT_SCRUB_PLACEHOLDER);
    expect(scrubContactDetails("No contact details here")).toEqual({
      text: "No contact details here", scrubbed: false,
    });
  });
  it("wanted validation: contact, types, suburbs, dates, lease", () => {
    const base = { campusSlug: "monash-clayton", suburbs: ["Clayton"], maxTrueCost: 300, types: ["room" as const] };
    expect(validateWanted(base)).toEqual([]);
    expect(validateWanted({ ...base, notes: "call 0412 345 678" })).toContain("contact_details_not_allowed_use_relay");
    expect(validateWanted({ ...base, householdPref: "sam at gmail dot com" })).toContain("contact_details_not_allowed_use_relay");
    expect(validateWanted({ ...base, types: ["castle" as never] })).toContain("type_invalid");
    expect(validateWanted({ ...base, moveInBy: "not-a-date" })).toContain("move_in_by_invalid");
    expect(validateWanted({ ...base, leaseWeeks: 999 })).toContain("lease_weeks_out_of_range");
    expect(validateWanted({ ...base, campusSlug: "Monash Clayton!" })).toContain("campus_required");
  });
  it("enquiry validation", () => {
    expect(validateEnquiry("Hi, is this available in February?", "student@example.com")).toEqual([]);
    expect(validateEnquiry("short", "student@example.com")).toContain("message_too_short");
    expect(validateEnquiry("Hi, is this available in February?", "nope")).toContain("reply_email_required_for_relay");
    expect(validateEnquiry("x".repeat(2001), "student@example.com")).toContain("message_too_long");
  });
});
