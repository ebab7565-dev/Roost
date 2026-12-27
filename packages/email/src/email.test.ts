import { describe, expect, it } from "vitest";
import { alertEmail, canSendAlert } from "./index";
describe("email", () => {
  it("consent gate", () => {
    expect(canSendAlert({consentedAt:"2026-12-27"})).toBe(true);
    expect(canSendAlert({consentedAt:"2026-12-27", unsubscribedAt:"2026-12-28"})).toBe(false);
  });
  it("alert includes unsubscribe", () => expect(alertEmail("Room","Clayton").body).toContain("Unsubscribe"));
});
