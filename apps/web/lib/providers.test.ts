import { describe, expect, it, vi } from "vitest";
import {
  createHostedProviders, createResendEmailProvider, createSupabaseAuthProvider,
  createSupabaseStorageProvider, providerStatus, type FetchLike,
} from "./providers";

const NOW = new Date("2027-01-01T00:00:00Z");
const env = {
  SUPABASE_URL: "https://proj.supabase.co",
  SUPABASE_ANON_KEY: "anon-secret-value",
  SUPABASE_SERVICE_ROLE_KEY: "service-secret-value",
  STORAGE_BUCKET: "listing-photos",
  EMAIL_PROVIDER_API_KEY: "email-secret-value",
  EMAIL_FROM: "Roost <hello@roost.example>",
};

type Call = { url: string; init?: Parameters<FetchLike>[1] };
function fakeFetch(
  respond: (call: Call) => { status?: number; body?: unknown } | Promise<never>,
): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetch: FetchLike = async (url, init) => {
    const call = { url, init };
    calls.push(call);
    const { status = 200, body = {} } = await respond(call);
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
    };
  };
  return { fetch, calls };
}

const b64url = (v: unknown) =>
  Buffer.from(JSON.stringify(v)).toString("base64url");
const jwt = (claims: Record<string, unknown>) =>
  `${b64url({ alg: "HS256" })}.${b64url(claims)}.signature`;
const userToken = (extra: Record<string, unknown> = {}) => jwt({
  sub: "user-1", role: "authenticated",
  exp: Math.floor(NOW.getTime() / 1000) + 3600, ...extra,
});

describe("fail-closed gating (demo / missing env)", () => {
  it("staging and public demo refuse everything without touching the network", async () => {
    for (const mode of [{ NESTEGG_STAGING: "1" }, { NESTEGG_PUBLIC_DEMO: "1" }]) {
      const { fetch, calls } = fakeFetch(() => ({ body: {} }));
      const p = createHostedProviders({ env: { ...env, ...mode }, fetch });
      expect(await p.auth.verifySession(userToken())).toEqual({ ok: false, error: "disabled_in_demo" });
      expect(await p.storage.createSignedUploadUrl({ path: "a/b.jpg" }))
        .toEqual({ ok: false, error: "disabled_in_demo" });
      expect(await p.email.send({ to: "a@example.com", subject: "Hi", text: "hi" }))
        .toEqual({ ok: false, error: "disabled_in_demo" });
      expect(calls).toHaveLength(0);
    }
  });

  it("missing env names the variables, never values, and skips fetch", async () => {
    const { fetch, calls } = fakeFetch(() => ({ body: {} }));
    const p = createHostedProviders({ env: {}, fetch });
    expect(await p.auth.verifySession(userToken()))
      .toEqual({ ok: false, error: "not_configured", missing: ["SUPABASE_URL", "SUPABASE_ANON_KEY"] });
    expect(await p.storage.createSignedUploadUrl({ path: "a.jpg" })).toEqual({
      ok: false, error: "not_configured",
      missing: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "STORAGE_BUCKET"],
    });
    expect(await p.email.send({ to: "a@example.com", subject: "Hi", text: "hi" }))
      .toEqual({ ok: false, error: "not_configured", missing: ["EMAIL_PROVIDER_API_KEY", "EMAIL_FROM"] });
    expect(calls).toHaveLength(0);
    expect(providerStatus({})).toMatchObject({ demo: false, auth: { configured: false } });
    expect(JSON.stringify(providerStatus(env))).not.toContain("secret-value");
    expect(providerStatus({ ...env, NESTEGG_PUBLIC_DEMO: "1" }).demo).toBe(true);
  });

  it("non-https / credentialed provider URLs are invalid config", async () => {
    const { fetch, calls } = fakeFetch(() => ({ body: {} }));
    const auth = createSupabaseAuthProvider({
      env: { ...env, SUPABASE_URL: "http://proj.supabase.co" }, fetch, now: () => NOW,
    });
    expect(await auth.verifySession(userToken())).toEqual({ ok: false, error: "invalid_config" });
    const email = createResendEmailProvider({
      env, fetch, endpointUrl: "https://user:pass@api.resend.com/emails",
    });
    expect(await email.send({ to: "a@example.com", subject: "Hi", text: "hi" }))
      .toEqual({ ok: false, error: "invalid_config" });
    expect(calls).toHaveLength(0);
  });
});

describe("Supabase Auth session verify / role mapping", () => {
  const provider = (body: unknown, status = 200) => {
    const fake = fakeFetch(() => ({ status, body }));
    return {
      ...fake,
      auth: createSupabaseAuthProvider({ env, fetch: fake.fetch, now: () => NOW }),
    };
  };

  it("verifies against /auth/v1/user and maps app_metadata role", async () => {
    const { auth, calls } = provider({
      id: "user-1", email: "sam@example.com", role: "authenticated",
      app_metadata: { role: "operator" }, user_metadata: { role: "admin" },
    });
    const res = await auth.verifySession(userToken());
    expect(res).toEqual({
      ok: true, email: "sam@example.com",
      session: { userId: "user-1", role: "operator", expiresAt: "2027-01-01T01:00:00.000Z" },
    });
    expect(calls[0]!.url).toBe("https://proj.supabase.co/auth/v1/user");
    expect(calls[0]!.init?.headers?.apikey).toBe("anon-secret-value");
    expect(calls[0]!.init?.headers?.Authorization).toMatch(/^Bearer /);
  });

  it("no role claim defaults to student; roles array picks highest valid", async () => {
    const plain = provider({ id: "user-1", role: "authenticated", app_metadata: {} });
    expect(await plain.auth.verifySession(userToken()))
      .toMatchObject({ ok: true, session: { role: "student" } });
    const multi = provider({
      id: "user-1", role: "authenticated",
      app_metadata: { roles: ["student", "moderator", "nonsense"] },
    });
    expect(await multi.auth.verifySession(userToken()))
      .toMatchObject({ ok: true, session: { role: "moderator" } });
  });

  it("unknown role claim, service-role token, and sub mismatch fail closed", async () => {
    const badRole = provider({ id: "user-1", app_metadata: { role: "superuser" } });
    expect(await badRole.auth.verifySession(userToken()))
      .toEqual({ ok: false, error: "invalid_role_claim" });
    const svc = provider({ id: "user-1", app_metadata: {} });
    expect(await svc.auth.verifySession(userToken({ role: "service_role" })))
      .toEqual({ ok: false, error: "unauthorized" });
    expect(svc.calls).toHaveLength(0);
    const mismatch = provider({ id: "someone-else", app_metadata: {} });
    expect(await mismatch.auth.verifySession(userToken()))
      .toEqual({ ok: false, error: "invalid_token" });
  });

  it("expired/malformed tokens never reach the network; 401 is unauthorized", async () => {
    const { auth, calls } = provider({ id: "user-1" });
    const expired = userToken({ exp: Math.floor(NOW.getTime() / 1000) - 10 });
    expect(await auth.verifySession(expired)).toEqual({ ok: false, error: "session_expired" });
    expect(await auth.verifySession("not-a-jwt")).toEqual({ ok: false, error: "invalid_token" });
    expect(await auth.verifySession("")).toEqual({ ok: false, error: "invalid_token" });
    expect(calls).toHaveLength(0);
    const denied = provider({ msg: "bad token secret-detail" }, 401);
    const res = await denied.auth.verifySession(userToken());
    expect(res).toEqual({ ok: false, error: "unauthorized", status: 401 });
    expect(JSON.stringify(res)).not.toContain("secret-detail");
  });
});

describe("Supabase Storage signed upload URL", () => {
  it("signs with the service-role key and absolutises the returned URL", async () => {
    const { fetch, calls } = fakeFetch(() => ({
      body: { url: "/object/upload/sign/listing-photos/listings/a%20b.jpg?token=tok123", token: "tok123" },
    }));
    const storage = createSupabaseStorageProvider({ env, fetch });
    const res = await storage.createSignedUploadUrl({ path: "listings/a b.jpg", upsert: true });
    expect(res).toEqual({
      ok: true, bucket: "listing-photos", path: "listings/a b.jpg", token: "tok123",
      signedUrl: "https://proj.supabase.co/storage/v1/object/upload/sign/listing-photos/listings/a%20b.jpg?token=tok123",
    });
    expect(calls[0]!.url).toBe(
      "https://proj.supabase.co/storage/v1/object/upload/sign/listing-photos/listings/a%20b.jpg");
    expect(calls[0]!.init?.method).toBe("POST");
    expect(calls[0]!.init?.headers?.Authorization).toBe("Bearer service-secret-value");
    expect(calls[0]!.init?.headers?.["x-upsert"]).toBe("true");
  });

  it("rejects traversal/absolute paths and off-origin signed URLs", async () => {
    const { fetch, calls } = fakeFetch(() => ({
      body: { url: "https://evil.example/object/upload/sign/x?token=t", token: "t" },
    }));
    const storage = createSupabaseStorageProvider({ env, fetch });
    for (const path of ["../secret", "/abs.jpg", "a//b.jpg", "a\\b.jpg", ""]) {
      expect(await storage.createSignedUploadUrl({ path }))
        .toEqual({ ok: false, error: "invalid_input" });
    }
    expect(calls).toHaveLength(0);
    expect(await storage.createSignedUploadUrl({ path: "a.jpg" }))
      .toMatchObject({ ok: false, error: "invalid_response" });
  });

  it("anon key alone cannot sign; provider errors carry status only", async () => {
    const { fetch } = fakeFetch(() => ({ status: 404, body: { message: "bucket missing detail" } }));
    const noService = createSupabaseStorageProvider({
      env: { ...env, SUPABASE_SERVICE_ROLE_KEY: undefined }, fetch,
    });
    expect(await noService.createSignedUploadUrl({ path: "a.jpg" }))
      .toEqual({ ok: false, error: "not_configured", missing: ["SUPABASE_SERVICE_ROLE_KEY"] });
    const storage = createSupabaseStorageProvider({ env, fetch });
    const res = await storage.createSignedUploadUrl({ path: "a.jpg" });
    expect(res).toEqual({ ok: false, error: "provider_rejected", status: 404 });
    expect(JSON.stringify(res)).not.toContain("secret-value");
  });
});

describe("Resend-style email adapter", () => {
  it("posts the Resend-shaped payload with idempotency key", async () => {
    const { fetch, calls } = fakeFetch(() => ({ body: { id: "email_123" } }));
    const email = createResendEmailProvider({ env, fetch });
    const res = await email.send({
      to: ["sam@example.com"], replyTo: "team@roost.example",
      subject: "New place in Clayton", text: "Details inside.",
      tags: [{ name: "kind", value: "alert" }], idempotencyKey: "alert-1",
    });
    expect(res).toEqual({ ok: true, id: "email_123" });
    expect(calls[0]!.url).toBe("https://api.resend.com/emails");
    expect(calls[0]!.init?.headers?.Authorization).toBe("Bearer email-secret-value");
    expect(calls[0]!.init?.headers?.["Idempotency-Key"]).toBe("alert-1");
    expect(JSON.parse(calls[0]!.init!.body!)).toEqual({
      from: "Roost <hello@roost.example>", to: ["sam@example.com"],
      reply_to: "team@roost.example", subject: "New place in Clayton",
      text: "Details inside.", tags: [{ name: "kind", value: "alert" }],
    });
  });

  it("rejects header injection, bad recipients and empty bodies pre-flight", async () => {
    const { fetch, calls } = fakeFetch(() => ({ body: { id: "x" } }));
    const email = createResendEmailProvider({ env, fetch });
    const bad = [
      { to: "a@example.com", subject: "Hi\r\nBcc: x@example.com", text: "hi" },
      { to: "not-an-email", subject: "Hi", text: "hi" },
      { to: [], subject: "Hi", text: "hi" },
      { to: "a@example.com", subject: "Hi" },
      { to: "a@example.com", subject: "", text: "hi" },
    ];
    for (const msg of bad) {
      expect(await email.send(msg)).toEqual({ ok: false, error: "invalid_input" });
    }
    expect(calls).toHaveLength(0);
  });

  it("non-2xx and id-less 2xx are failures, never claimed sent", async () => {
    const rejected = createResendEmailProvider({
      env, fetch: fakeFetch(() => ({ status: 422, body: { message: "domain not verified" } })).fetch,
    });
    const res = await rejected.send({ to: "a@example.com", subject: "Hi", text: "hi" });
    expect(res).toEqual({ ok: false, error: "provider_rejected", status: 422 });
    expect(JSON.stringify(res)).not.toContain("domain not verified");
    const noId = createResendEmailProvider({
      env, fetch: fakeFetch(() => ({ body: {} })).fetch,
    });
    expect(await noId.send({ to: "a@example.com", subject: "Hi", text: "hi" }))
      .toMatchObject({ ok: false, error: "invalid_response" });
  });
});

describe("timeouts and network failures", () => {
  it("times out (and aborts) when the provider hangs", async () => {
    let aborted = false;
    const hanging: FetchLike = (_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        aborted = true;
        reject(new Error("aborted with secret-detail"));
      });
    });
    const email = createResendEmailProvider({ env, fetch: hanging, timeoutMs: 10 });
    const res = await email.send({ to: "a@example.com", subject: "Hi", text: "hi" });
    expect(res).toEqual({ ok: false, error: "timeout" });
    expect(aborted).toBe(true);
    expect(JSON.stringify(res)).not.toContain("secret-detail");
  });

  it("network throws map to provider_unavailable without echoing the error", async () => {
    const fetch = vi.fn(async () => { throw new Error("ECONNREFUSED secret-host"); });
    const storage = createSupabaseStorageProvider({ env, fetch: fetch as unknown as FetchLike });
    const res = await storage.createSignedUploadUrl({ path: "a.jpg" });
    expect(res).toEqual({ ok: false, error: "provider_unavailable" });
    expect(JSON.stringify(res)).not.toContain("secret-host");
  });
});
