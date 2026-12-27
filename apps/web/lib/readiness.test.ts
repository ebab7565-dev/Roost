import { describe, expect, it } from "vitest";
import { authorize, canModerate, isSessionValid, moderationAccess, type Session } from "./auth";
import { assertProductionEnv, isPublicDemoMode, isStagingMode, validateEnv } from "./env";
import {
  JsonFileRepository, MemoryRepository, PostgresRepository, selectRepository,
} from "./repository";

const session = (role: Session["role"], expiresAt = "2999-01-01T00:00:00Z"): Session =>
  ({ userId: "u1", role, expiresAt });

describe("env validation (names only, fail loud in production mode)", () => {
  it("dev mode needs nothing; production mode requires DATABASE_URL + AUTH_SECRET", () => {
    expect(validateEnv({}).ok).toBe(true);
    const prod = validateEnv({ NESTEGG_PRODUCTION_MODE: "1" });
    expect(prod.ok).toBe(false);
    expect(prod.missing).toEqual(["DATABASE_URL", "AUTH_SECRET"]);
    expect(validateEnv({
      NESTEGG_PRODUCTION_MODE: "1", DATABASE_URL: "postgres://example", AUTH_SECRET: "x",
    }).ok).toBe(true);
  });
  it("assert throws naming missing vars, never values; dev flag warned in prod", () => {
    expect(() => assertProductionEnv({ NESTEGG_PRODUCTION_MODE: "1", DATABASE_URL: "postgres://secret-host" }))
      .toThrow(/AUTH_SECRET/);
    try {
      assertProductionEnv({ NESTEGG_PRODUCTION_MODE: "1", DATABASE_URL: "postgres://secret-host" });
    } catch (e) {
      expect((e as Error).message).not.toContain("secret-host");
    }
    expect(() => assertProductionEnv({})).not.toThrow();
    expect(validateEnv({ NESTEGG_PRODUCTION_MODE: "1", DATABASE_URL: "x", AUTH_SECRET: "y",
      NESTEGG_ALLOW_DEV_MODERATION: "1" }).warnings.join()).toContain("ignored in production");
    expect(validateEnv({ NESTEGG_REPOSITORY: "postgres" }).missing).toContain("DATABASE_URL");
  });
});

describe("session/role guards", () => {
  it("expired or malformed sessions grant nothing", () => {
    expect(isSessionValid(session("admin"))).toBe(true);
    expect(isSessionValid(session("admin", "2020-01-01T00:00:00Z"))).toBe(false);
    expect(isSessionValid(null)).toBe(false);
    expect(canModerate(session("admin", "2020-01-01T00:00:00Z"))).toBe(false);
  });
  it("role matrix: students post, moderators moderate, only admin admins", () => {
    expect(authorize(session("student"), "post_listing").ok).toBe(true);
    expect(authorize(session("student"), "moderate").ok).toBe(false);
    expect(authorize(session("moderator"), "moderate").ok).toBe(true);
    expect(authorize(session("moderator"), "admin").ok).toBe(false);
    expect(authorize(session("admin"), "admin").ok).toBe(true);
    expect(authorize(session("operator"), "manage_partners").ok).toBe(true);
    expect(authorize(null, "post_listing").errors).toContain("authentication_required");
  });
  it("moderationAccess: session wins, dev flag local-only, prod kills flag", () => {
    expect(moderationAccess({}, session("moderator"))).toEqual({ allowed: true, via: "session" });
    expect(moderationAccess({ NESTEGG_ALLOW_DEV_MODERATION: "1" })).toEqual({ allowed: true, via: "dev_flag" });
    expect(moderationAccess({
      NESTEGG_ALLOW_DEV_MODERATION: "1", NESTEGG_PRODUCTION_MODE: "1",
    })).toEqual({ allowed: false, via: "none" });
    expect(moderationAccess({
      NESTEGG_PRODUCTION_MODE: "1", DATABASE_URL: "x", AUTH_SECRET: "y",
    }, session("admin"))).toEqual({ allowed: true, via: "session" });
    expect(moderationAccess({})).toEqual({ allowed: false, via: "none" });
  });
});

describe("repository adapters", () => {
  it("memory and dev-json adapters round-trip; selection is explicit", () => {
    const mem = new MemoryRepository();
    const db = mem.load();
    db.posterContacts["l1"] = "poster@example.com";
    mem.save(db);
    expect(mem.load().posterContacts["l1"]).toBe("poster@example.com");
    expect(selectRepository({ NESTEGG_REPOSITORY: "memory" }).kind).toBe("memory");
    expect(selectRepository({}).kind).toBe("dev-json");
    expect(new JsonFileRepository("/nonexistent-dir-xyz/store.json").load().listings).toEqual([]);
  });
  it("postgres stub throws not-configured; production selection fails loud first", () => {
    expect(() => new PostgresRepository().load()).toThrow(/postgres_not_configured/);
    expect(() => new PostgresRepository("postgres://example").save(new MemoryRepository().load()))
      .toThrow(/stub until Eb approves/);
    expect(() => selectRepository({ NESTEGG_PRODUCTION_MODE: "1" })).toThrow(/DATABASE_URL/);
    expect(selectRepository({
      NESTEGG_PRODUCTION_MODE: "1", DATABASE_URL: "postgres://example", AUTH_SECRET: "x",
    }).kind).toBe("postgres");
  });
});

describe("staging preview mode (safe by construction)", () => {
  it("staging needs no secrets; staging+production together fails loud", () => {
    expect(isStagingMode({ NESTEGG_STAGING: "1" })).toBe(true);
    expect(validateEnv({ NESTEGG_STAGING: "1" }).ok).toBe(true);
    const both = validateEnv({ NESTEGG_STAGING: "1", NESTEGG_PRODUCTION_MODE: "1",
      DATABASE_URL: "x", AUTH_SECRET: "y" });
    expect(both.ok).toBe(false);
    expect(both.missing.join()).toContain("cannot both be 1");
  });
  it("staging forces memory store and kills dev moderation", () => {
    expect(selectRepository({ NESTEGG_STAGING: "1" }).kind).toBe("memory");
    expect(selectRepository({ NESTEGG_STAGING: "1", NESTEGG_REPOSITORY: "postgres" }).kind).toBe("memory");
    expect(moderationAccess({ NESTEGG_STAGING: "1", NESTEGG_ALLOW_DEV_MODERATION: "1" }))
      .toEqual({ allowed: false, via: "none" });
    expect(validateEnv({ NESTEGG_STAGING: "1", NESTEGG_ALLOW_DEV_MODERATION: "1" })
      .warnings.join()).toContain("ignored in staging");
  });
  it("public demo is read-only shaped: memory, no dev moderation, no production mix", () => {
    expect(isPublicDemoMode({ NESTEGG_PUBLIC_DEMO: "1" })).toBe(true);
    expect(validateEnv({ NESTEGG_PUBLIC_DEMO: "1" }).ok).toBe(true);
    expect(selectRepository({ NESTEGG_PUBLIC_DEMO: "1", NESTEGG_REPOSITORY: "postgres" }).kind)
      .toBe("memory");
    expect(moderationAccess({ NESTEGG_PUBLIC_DEMO: "1", NESTEGG_ALLOW_DEV_MODERATION: "1" }))
      .toEqual({ allowed: false, via: "none" });
    const both = validateEnv({ NESTEGG_PUBLIC_DEMO: "1", NESTEGG_PRODUCTION_MODE: "1",
      DATABASE_URL: "x", AUTH_SECRET: "y" });
    expect(both.ok).toBe(false);
    expect(both.missing.join()).toContain("cannot both be 1");
  });
});
