/**
 * Session/role types and guard helpers (code only — no auth provider, no
 * accounts, no secrets yet). When Eb approves an auth provider, its session
 * is mapped onto `Session` here and every privileged route checks a guard
 * from this module instead of trusting the dev flag.
 *
 * Until then moderation/rights-confirmation stay dev-gated
 * (NESTEGG_ALLOW_DEV_MODERATION=1, local only, always off in production mode).
 */
import { isProductionMode, isResearchCatalogueMode, type EnvMap } from "./env";

export type Role = "student" | "poster" | "operator" | "moderator" | "admin";
export const ROLES: Role[] = ["student", "poster", "operator", "moderator", "admin"];

export interface Session {
  userId: string;
  role: Role;
  /** ISO timestamp; expired sessions grant nothing. */
  expiresAt: string;
}

export function isSessionValid(session: Session | null | undefined, now = new Date()): session is Session {
  return Boolean(
    session && session.userId && ROLES.includes(session.role) &&
    !Number.isNaN(Date.parse(session.expiresAt)) &&
    now.getTime() < new Date(session.expiresAt).getTime(),
  );
}

export function hasRole(session: Session | null | undefined, ...roles: Role[]): boolean {
  return isSessionValid(session) && roles.includes(session.role);
}

export type GuardedAction = "post_listing" | "post_wanted" | "moderate" | "admin" | "manage_partners";
const ACTION_ROLES: Record<GuardedAction, Role[]> = {
  post_listing: ["student", "poster", "operator", "moderator", "admin"],
  post_wanted: ["student", "poster", "operator", "moderator", "admin"],
  moderate: ["moderator", "admin"],
  admin: ["admin"],
  manage_partners: ["operator", "admin"],
};

export function authorize(
  session: Session | null | undefined, action: GuardedAction,
): { ok: boolean; errors: string[] } {
  if (!isSessionValid(session)) return { ok: false, errors: ["authentication_required"] };
  if (!ACTION_ROLES[action].includes(session.role))
    return { ok: false, errors: [`forbidden_role_${session.role}_cannot_${action}`] };
  return { ok: true, errors: [] };
}

export function canModerate(session: Session | null | undefined): boolean {
  return authorize(session, "moderate").ok;
}

/**
 * The one gate privileged dev routes use. Access is granted by a real
 * moderator/admin session, OR — local development only — the explicit dev
 * flag. Production, staging and public demo modes kill the dev flag unconditionally.
 */
export function moderationAccess(
  env: EnvMap = process.env, session?: Session | null,
): { allowed: boolean; via: "session" | "dev_flag" | "none" } {
  if (canModerate(session)) return { allowed: true, via: "session" };
  if (!isProductionMode(env) && !isResearchCatalogueMode(env) && env.NESTEGG_ALLOW_DEV_MODERATION === "1")
    return { allowed: true, via: "dev_flag" };
  return { allowed: false, via: "none" };
}
