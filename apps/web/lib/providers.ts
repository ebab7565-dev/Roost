/**
 * Hosted integration clients (server-only — never import from a client
 * component: these read service-role / provider secrets from env).
 *
 * Provider-agnostic interfaces with fetch-based adapters, no SDK deps:
 *   - Supabase Auth REST: verify a user access token, map onto `Session`.
 *   - Supabase Storage REST: request a signed upload URL.
 *   - Resend-style email: generic HTTPS POST (endpoint overridable).
 *
 * Fail-closed rules, in order, for every call:
 *   1. Staging / public-demo mode: always refuse, never touch the network.
 *   2. Missing env: refuse naming the missing variables (names only).
 *   3. Invalid config/input, timeout, network error, non-2xx, or a
 *      malformed provider response: refuse with a stable error code.
 * Nothing here logs, and no error/result ever echoes a secret, a token,
 * or a provider response body. `fetch` is injectable for tests.
 */
import { ROLES, isSessionValid, type Role, type Session } from "./auth";
import { isResearchCatalogueMode, type EnvMap } from "./env";

/* ------------------------------------------------------------------ types */

export type ProviderErrorCode =
  | "disabled_in_demo"
  | "not_configured"
  | "invalid_config"
  | "invalid_input"
  | "invalid_token"
  | "session_expired"
  | "invalid_role_claim"
  | "unauthorized"
  | "provider_rejected"
  | "provider_unavailable"
  | "timeout"
  | "invalid_response";

export interface ProviderFailure {
  ok: false;
  error: ProviderErrorCode;
  /** HTTP status from the provider, when one was received. */
  status?: number;
  /** Missing env var NAMES only — never values. */
  missing?: string[];
}
export type ProviderResult<T> = ({ ok: true } & T) | ProviderFailure;

const fail = (error: ProviderErrorCode, extra?: Partial<ProviderFailure>): ProviderFailure =>
  ({ ok: false, error, ...extra });

/** Minimal structural fetch so tests can inject a fake without a DOM lib. */
export interface FetchResponseLike {
  ok: boolean;
  status: number;
  text(): Promise<string>;
}
export type FetchLike = (
  input: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
) => Promise<FetchResponseLike>;

export interface ProviderDeps {
  env?: EnvMap;
  fetch?: FetchLike;
  /** Per-request timeout. Default 5s, clamped to [1ms, 30s]. */
  timeoutMs?: number;
  /** Clock override for tests. */
  now?: () => Date;
}

export interface AuthProvider {
  verifySession(accessToken: string): Promise<ProviderResult<{ session: Session; email?: string }>>;
}
export interface SignedUploadInput {
  /** Defaults to STORAGE_BUCKET. */
  bucket?: string;
  /** Object path inside the bucket, e.g. "listings/abc/photo.jpg". */
  path: string;
  upsert?: boolean;
}
export interface StorageProvider {
  createSignedUploadUrl(
    input: SignedUploadInput,
  ): Promise<ProviderResult<{ bucket: string; path: string; signedUrl: string; token: string }>>;
}
export interface EmailMessage {
  /** Defaults to EMAIL_FROM. Plain address or "Name <address>". */
  from?: string;
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  replyTo?: string;
  subject: string;
  text?: string;
  html?: string;
  tags?: { name: string; value: string }[];
  /** Passed through as the Idempotency-Key header when set. */
  idempotencyKey?: string;
}
export interface EmailProvider {
  send(message: EmailMessage): Promise<ProviderResult<{ id: string }>>;
}
export interface HostedProviders {
  auth: AuthProvider;
  storage: StorageProvider;
  email: EmailProvider;
}

/* ------------------------------------------------------------ shared bits */

const DEFAULT_TIMEOUT_MS = 5_000;
const MAX_BODY_CHARS = 1_000_000;

function resolveFetch(deps: ProviderDeps): FetchLike | null {
  if (deps.fetch) return deps.fetch;
  return typeof globalThis.fetch === "function"
    ? (globalThis.fetch.bind(globalThis) as FetchLike)
    : null;
}

/** https everywhere; plain http only for a local dev stack. No embedded
 *  credentials, query or fragment — those would leak or confuse routing. */
function parseBaseUrl(raw: string | undefined): URL | null {
  if (!raw?.trim()) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1";
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
  if (url.username || url.password || url.search || url.hash) return null;
  return url;
}

interface HttpOutcome {
  status: number;
  ok: boolean;
  json: unknown;
}

/** One JSON request with a hard timeout. The timeout wins even if the
 *  underlying fetch ignores the abort signal; the request is aborted too. */
async function requestJson(
  fetchFn: FetchLike,
  timeoutMs: number,
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
): Promise<ProviderResult<{ http: HttpOutcome }>> {
  const ms = Number.isFinite(timeoutMs)
    ? Math.min(30_000, Math.max(1, timeoutMs))
    : DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<ProviderFailure>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(fail("timeout"));
    }, ms);
  });
  const attempt = (async (): Promise<ProviderResult<{ http: HttpOutcome }>> => {
    let res: FetchResponseLike;
    try {
      res = await fetchFn(url, { ...init, signal: controller.signal });
    } catch {
      // Never surface the thrown message: it can embed URLs/headers.
      return controller.signal.aborted ? fail("timeout") : fail("provider_unavailable");
    }
    let text: string;
    try {
      text = await res.text();
    } catch {
      return fail("provider_unavailable", { status: res.status });
    }
    if (text.length > MAX_BODY_CHARS) return fail("invalid_response", { status: res.status });
    let json: unknown = null;
    if (text.trim()) {
      try {
        json = JSON.parse(text);
      } catch {
        return res.ok
          ? fail("invalid_response", { status: res.status })
          : fail(statusError(res.status), { status: res.status });
      }
    }
    return { ok: true, http: { status: res.status, ok: res.ok, json } };
  })();
  try {
    return await Promise.race([attempt, timedOut]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function statusError(status: number): ProviderErrorCode {
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 408) return "timeout";
  if (status === 429 || status >= 500) return "provider_unavailable";
  return "provider_rejected";
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Gate shared by all adapters: demo first, then missing env names. */
function gate(env: EnvMap, required: [name: string, value: string | undefined][]): ProviderFailure | null {
  if (isResearchCatalogueMode(env)) return fail("disabled_in_demo");
  const missing = required.filter(([, v]) => !v?.trim()).map(([name]) => name);
  return missing.length ? fail("not_configured", { missing }) : null;
}

/* ---------------------------------------------------------- Supabase Auth */

export interface SupabaseAuthOptions extends ProviderDeps {
  supabaseUrl?: string;
  /** Anon key preferred (least privilege); service-role accepted server-side. */
  anonKey?: string;
  serviceRoleKey?: string;
}

/** Decode (not verify) the JWT payload: only for exp/sub cross-checks.
 *  Authenticity comes from the Auth server round-trip, never from this. */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]+$/.test(p))) return null;
  try {
    const b64 = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = typeof atob === "function"
      ? decodeURIComponent(
          Array.from(atob(padded), (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`).join(""),
        )
      : Buffer.from(padded, "base64").toString("utf8");
    const parsed: unknown = JSON.parse(json);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

const ROLE_RANK: Record<Role, number> = { student: 0, poster: 1, operator: 2, moderator: 3, admin: 4 };

/**
 * Role comes ONLY from app_metadata (server-controlled). user_metadata is
 * user-editable and is never read — trusting it would be self-service
 * privilege escalation. Absent claim = least-privilege "student"; a claim
 * that is present but unknown fails closed rather than silently downgrading.
 */
function mapRole(user: Record<string, unknown>): Role | null {
  const meta = isRecord(user.app_metadata) ? user.app_metadata : {};
  const claim = meta.role ?? meta.roles;
  if (claim === undefined || claim === null) return "student";
  const names = (Array.isArray(claim) ? claim : [claim])
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim().toLowerCase());
  if (!names.length) return null;
  const valid = names.filter((n): n is Role => (ROLES as string[]).includes(n));
  if (!valid.length) return null;
  return valid.sort((a, b) => ROLE_RANK[b] - ROLE_RANK[a])[0]!;
}

export function createSupabaseAuthProvider(options: SupabaseAuthOptions = {}): AuthProvider {
  const env = options.env ?? process.env;
  const now = options.now ?? (() => new Date());
  return {
    async verifySession(accessToken) {
      const supabaseUrl = options.supabaseUrl ?? env.SUPABASE_URL;
      const apiKey = options.anonKey ?? env.SUPABASE_ANON_KEY
        ?? options.serviceRoleKey ?? env.SUPABASE_SERVICE_ROLE_KEY;
      const blocked = gate(env, [
        ["SUPABASE_URL", supabaseUrl],
        ["SUPABASE_ANON_KEY", apiKey],
      ]);
      if (blocked) return blocked;
      const base = parseBaseUrl(supabaseUrl);
      if (!base) return fail("invalid_config");
      const fetchFn = resolveFetch(options);
      if (!fetchFn) return fail("provider_unavailable");

      if (typeof accessToken !== "string" || !accessToken || accessToken.length > 8192
        || /\s/.test(accessToken)) return fail("invalid_token");
      const payload = decodeJwtPayload(accessToken);
      const exp = payload?.exp;
      if (!payload || typeof exp !== "number" || !Number.isFinite(exp)) return fail("invalid_token");
      // Postgres-level roles are not user sessions.
      if (payload.role === "service_role" || payload.role === "anon") return fail("unauthorized");
      const expiresAt = new Date(exp * 1000);
      if (Number.isNaN(expiresAt.getTime())) return fail("invalid_token");
      if (now().getTime() >= expiresAt.getTime()) return fail("session_expired");

      const res = await requestJson(fetchFn, options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        `${base.origin}${base.pathname.replace(/\/$/, "")}/auth/v1/user`, {
          method: "GET",
          headers: { apikey: apiKey!.trim(), Authorization: `Bearer ${accessToken}` },
        });
      if (!res.ok) return res;
      const { http } = res;
      if (!http.ok) return fail(statusError(http.status), { status: http.status });
      const user = http.json;
      if (!isRecord(user) || typeof user.id !== "string" || !user.id) {
        return fail("invalid_response", { status: http.status });
      }
      if (user.role === "service_role" || user.role === "anon") return fail("unauthorized");
      if (typeof payload.sub === "string" && payload.sub !== user.id) return fail("invalid_token");
      const role = mapRole(user);
      if (!role) return fail("invalid_role_claim");
      const session: Session = { userId: user.id, role, expiresAt: expiresAt.toISOString() };
      if (!isSessionValid(session, now())) return fail("session_expired");
      return {
        ok: true,
        session,
        ...(typeof user.email === "string" && user.email ? { email: user.email } : {}),
      };
    },
  };
}

/* ------------------------------------------------------- Supabase Storage */

export interface SupabaseStorageOptions extends ProviderDeps {
  supabaseUrl?: string;
  /** Signing requires the service-role key; the anon key is never used here. */
  serviceRoleKey?: string;
  bucket?: string;
}

const BUCKET_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;

const hasControlChars = (v: string): boolean =>
  [...v].some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f);

function validObjectPath(path: unknown): path is string {
  return typeof path === "string" && path.length > 0 && path.length <= 1024
    && !path.startsWith("/") && !path.endsWith("/") && !path.includes("\\")
    && !hasControlChars(path)
    && path.split("/").every((seg) => seg !== "" && seg !== "." && seg !== "..");
}

export function createSupabaseStorageProvider(options: SupabaseStorageOptions = {}): StorageProvider {
  const env = options.env ?? process.env;
  return {
    async createSignedUploadUrl(input) {
      const supabaseUrl = options.supabaseUrl ?? env.SUPABASE_URL;
      const serviceRoleKey = options.serviceRoleKey ?? env.SUPABASE_SERVICE_ROLE_KEY;
      const bucket = input?.bucket ?? options.bucket ?? env.STORAGE_BUCKET;
      const blocked = gate(env, [
        ["SUPABASE_URL", supabaseUrl],
        ["SUPABASE_SERVICE_ROLE_KEY", serviceRoleKey],
        ["STORAGE_BUCKET", bucket],
      ]);
      if (blocked) return blocked;
      const base = parseBaseUrl(supabaseUrl);
      if (!base) return fail("invalid_config");
      if (!bucket || !BUCKET_RE.test(bucket) || !validObjectPath(input?.path)) {
        return fail("invalid_input");
      }
      const fetchFn = resolveFetch(options);
      if (!fetchFn) return fail("provider_unavailable");

      const root = `${base.origin}${base.pathname.replace(/\/$/, "")}`;
      const encodedPath = input.path.split("/").map(encodeURIComponent).join("/");
      const res = await requestJson(fetchFn, options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        `${root}/storage/v1/object/upload/sign/${encodeURIComponent(bucket)}/${encodedPath}`, {
          method: "POST",
          headers: {
            apikey: serviceRoleKey!.trim(),
            Authorization: `Bearer ${serviceRoleKey!.trim()}`,
            "Content-Type": "application/json",
            ...(input.upsert ? { "x-upsert": "true" } : {}),
          },
          body: "{}",
        });
      if (!res.ok) return res;
      const { http } = res;
      if (!http.ok) return fail(statusError(http.status), { status: http.status });
      const data = http.json;
      if (!isRecord(data) || typeof data.url !== "string" || !data.url
        || typeof data.token !== "string" || !data.token) {
        return fail("invalid_response", { status: http.status });
      }
      // The returned URL carries the upload token: only ever hand back one
      // on the configured Supabase origin, never a provider-supplied host.
      let signedUrl: string;
      if (data.url.startsWith("/storage/v1/")) signedUrl = `${root}${data.url}`;
      else if (data.url.startsWith("/object/")) signedUrl = `${root}/storage/v1${data.url}`;
      else {
        const absolute = parseBaseUrl(data.url.split("?")[0]);
        if (!absolute || absolute.origin !== base.origin) {
          return fail("invalid_response", { status: http.status });
        }
        signedUrl = data.url;
      }
      return { ok: true, bucket, path: input.path, signedUrl, token: data.token };
    },
  };
}

/* --------------------------------------------------- Resend-style email */

export interface ResendEmailOptions extends ProviderDeps {
  apiKey?: string;
  from?: string;
  /** Generic HTTPS endpoint; defaults to Resend's send endpoint. */
  endpointUrl?: string;
}

const EMAIL_RE = /^[^\s@<>()[\]\\.,;:"]+@[^\s@<>()[\]\\.,;:"]+\.[^\s@<>()[\]\\.,;:"]+$/;
const MAX_RECIPIENTS = 50;
const MAX_BODY_FIELD_CHARS = 256_000;

/** Plain address or "Display Name <address>"; CR/LF always rejected. */
function validMailbox(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim() || value.length > 320 || hasControlChars(value)) {
    return false;
  }
  const angled = value.trim().match(/^(.*)<([^<>]+)>$/);
  const address = angled ? angled[2]!.trim() : value.trim();
  if (angled && /[<>\r\n]/.test(angled[1]!)) return false;
  return EMAIL_RE.test(address);
}

function recipientList(value: string | string[] | undefined): string[] | null {
  if (value === undefined) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.every((v) => validMailbox(v)) ? list.map((v) => v.trim()) : null;
}

export function createResendEmailProvider(options: ResendEmailOptions = {}): EmailProvider {
  const env = options.env ?? process.env;
  return {
    async send(message) {
      const apiKey = options.apiKey ?? env.EMAIL_PROVIDER_API_KEY;
      const from = message?.from ?? options.from ?? env.EMAIL_FROM;
      const blocked = gate(env, [
        ["EMAIL_PROVIDER_API_KEY", apiKey],
        ["EMAIL_FROM", from],
      ]);
      if (blocked) return blocked;
      const endpoint = parseBaseUrl(
        options.endpointUrl ?? env.EMAIL_PROVIDER_URL ?? "https://api.resend.com/emails",
      );
      if (!endpoint) return fail("invalid_config");
      const fetchFn = resolveFetch(options);
      if (!fetchFn) return fail("provider_unavailable");

      const to = recipientList(message?.to);
      const cc = recipientList(message?.cc);
      const bcc = recipientList(message?.bcc);
      const subject = message?.subject;
      const invalid = !validMailbox(from)
        || !to?.length || cc === null || bcc === null
        || (to?.length ?? 0) + (cc?.length ?? 0) + (bcc?.length ?? 0) > MAX_RECIPIENTS
        || typeof subject !== "string" || !subject.trim() || subject.length > 500
        || /[\r\n]/.test(subject)
        || (message.replyTo !== undefined && !validMailbox(message.replyTo))
        || (!message.text && !message.html)
        || (message.text !== undefined && (typeof message.text !== "string"
          || message.text.length > MAX_BODY_FIELD_CHARS))
        || (message.html !== undefined && (typeof message.html !== "string"
          || message.html.length > MAX_BODY_FIELD_CHARS))
        || (message.idempotencyKey !== undefined
          && !/^[A-Za-z0-9._-]{1,256}$/.test(message.idempotencyKey))
        || (message.tags !== undefined && (!Array.isArray(message.tags) || message.tags.length > 10
          || message.tags.some((t) => !/^[A-Za-z0-9_-]{1,256}$/.test(t?.name ?? "")
            || !/^[A-Za-z0-9_-]{1,256}$/.test(t?.value ?? ""))));
      if (invalid) return fail("invalid_input");

      const res = await requestJson(fetchFn, options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        endpoint.toString(), {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey!.trim()}`,
            "Content-Type": "application/json",
            ...(message.idempotencyKey ? { "Idempotency-Key": message.idempotencyKey } : {}),
          },
          body: JSON.stringify({
            from: from!.trim(),
            to,
            ...(cc?.length ? { cc } : {}),
            ...(bcc?.length ? { bcc } : {}),
            ...(message.replyTo ? { reply_to: message.replyTo.trim() } : {}),
            subject,
            ...(message.text ? { text: message.text } : {}),
            ...(message.html ? { html: message.html } : {}),
            ...(message.tags?.length ? { tags: message.tags } : {}),
          }),
        });
      if (!res.ok) return res;
      const { http } = res;
      if (!http.ok) return fail(statusError(http.status), { status: http.status });
      const data = http.json;
      if (!isRecord(data) || typeof data.id !== "string" || !data.id) {
        return fail("invalid_response", { status: http.status });
      }
      return { ok: true, id: data.id };
    },
  };
}

/* ------------------------------------------------------------- combined */

/** All three adapters from one env/deps bundle. Each still fails closed
 *  independently when only its own env is missing. */
export function createHostedProviders(deps: ProviderDeps = {}): HostedProviders {
  return {
    auth: createSupabaseAuthProvider(deps),
    storage: createSupabaseStorageProvider(deps),
    email: createResendEmailProvider(deps),
  };
}

/** Names-only readiness for wiring/diagnostics. Never includes values. */
export function providerStatus(env: EnvMap = process.env): {
  demo: boolean;
  auth: { configured: boolean; missing: string[] };
  storage: { configured: boolean; missing: string[] };
  email: { configured: boolean; missing: string[] };
} {
  const check = (required: [string, string | undefined][]) => {
    const missing = required.filter(([, v]) => !v?.trim()).map(([name]) => name);
    return { configured: missing.length === 0, missing };
  };
  return {
    demo: isResearchCatalogueMode(env),
    auth: check([
      ["SUPABASE_URL", env.SUPABASE_URL],
      ["SUPABASE_ANON_KEY", env.SUPABASE_ANON_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY],
    ]),
    storage: check([
      ["SUPABASE_URL", env.SUPABASE_URL],
      ["SUPABASE_SERVICE_ROLE_KEY", env.SUPABASE_SERVICE_ROLE_KEY],
      ["STORAGE_BUCKET", env.STORAGE_BUCKET],
    ]),
    email: check([
      ["EMAIL_PROVIDER_API_KEY", env.EMAIL_PROVIDER_API_KEY],
      ["EMAIL_FROM", env.EMAIL_FROM],
    ]),
  };
}
