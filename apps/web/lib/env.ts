/**
 * Environment validation (names only — never log values).
 *
 * Production mode is the explicit NESTEGG_PRODUCTION_MODE=1 flag, NOT
 * NODE_ENV=production: `next build` runs with NODE_ENV=production in CI and
 * must not require hosted secrets. A real deployment sets
 * NESTEGG_PRODUCTION_MODE=1 plus the required names below; missing names fail
 * loud at startup instead of silently falling back to the dev JSON store.
 */
export type EnvMap = Record<string, string | undefined>;

/** Required before any production-mode run. Values live in hosting secrets. */
export const REQUIRED_PRODUCTION_ENV = ["DATABASE_URL", "AUTH_SECRET"] as const;
/** Documented in .env.example; required only when their feature is enabled. */
export const OPTIONAL_ENV = [
  "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY",
  "EMAIL_PROVIDER_API_KEY", "EMAIL_INBOUND_WEBHOOK_SECRET",
  "PTV_API_KEY", "SENTRY_DSN", "NEXT_PUBLIC_SITE_URL",
  "NESTEGG_PRODUCTION_MODE", "NESTEGG_STAGING", "NESTEGG_PUBLIC_DEMO",
  "NESTEGG_ALLOW_DEV_MODERATION", "NESTEGG_REPOSITORY",
  "NESTEGG_DEV_STORE", "ROOST_ADS_ENABLED", "ROOST_PROMOTIONS_ENABLED",
  "ROOST_PAYMENTS_ENABLED", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
  "ROOST_PHOTO_IMPORT_ENABLED",
  "STORAGE_BUCKET", "STORAGE_ACCESS_KEY_ID", "STORAGE_SECRET_ACCESS_KEY",
  "AUTH_PROVIDER", "EMAIL_FROM", "EMAIL_PROVIDER_URL", "STORAGE_PROVIDER", "ROOST_ANALYTICS_ENABLED",
  "ROOST_CRON_SECRET", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY",
] as const;

export function isProductionMode(env: EnvMap = process.env): boolean {
  return env.NESTEGG_PRODUCTION_MODE === "1";
}

/**
 * Staging is an explicit, safe preview mode (NESTEGG_STAGING=1), distinct
 * from production: noindex/robots blocked, in-memory store only (nothing
 * persists, no database, no secrets), dev moderation forced off, and the
 * labelled illustrative seed may be shown via the explicit toggle.
 * Staging and production together is a configuration error, never a
 * silent precedence rule.
 */
export function isStagingMode(env: EnvMap = process.env): boolean {
  return env.NESTEGG_STAGING === "1";
}

/**
 * Public demo is a read-only, non-commercial demonstration. It may show the
 * labelled research catalogue, but it is not production: no payments,
 * enquiries, submissions, accounts, persistent store or indexation.
 */
export function isPublicDemoMode(env: EnvMap = process.env): boolean {
  return env.NESTEGG_PUBLIC_DEMO === "1";
}

/** Modes allowed to display the labelled public-source research catalogue. */
export function isResearchCatalogueMode(env: EnvMap = process.env): boolean {
  return isStagingMode(env) || isPublicDemoMode(env);
}

/** Monetisation is built but off unless every explicit switch is on.
 *  Public demo/staging can never charge or serve paid ads. */
export function monetisationState(env: EnvMap = process.env) {
  const demo = isResearchCatalogueMode(env);
  const payments = !demo && env.ROOST_PAYMENTS_ENABLED === "1" && Boolean(env.STRIPE_SECRET_KEY?.trim());
  return {
    adsEnabled: payments && env.ROOST_ADS_ENABLED === "1",
    promotionsEnabled: payments && env.ROOST_PROMOTIONS_ENABLED === "1",
    paymentsEnabled: payments,
    weeklyPromotionFeeCents: 999,
    adSlotInterval: 8,
  };
}
/** Permission-gated listing photos: OFF by default. Only an explicit
 *  ROOST_PHOTO_IMPORT_ENABLED=1 outside staging/public-demo enables them,
 *  and per-operator + per-listing enables still apply in core. */
export function photoImportEnabled(env: EnvMap = process.env): boolean {
  return !isResearchCatalogueMode(env) && env.ROOST_PHOTO_IMPORT_ENABLED === "1";
}
export interface EnvValidation { ok: boolean; missing: string[]; warnings: string[]; }

export function validateEnv(env: EnvMap = process.env): EnvValidation {
  const missing: string[] = [];
  const warnings: string[] = [];
  if (isStagingMode(env) && isProductionMode(env))
    missing.push("NESTEGG_STAGING and NESTEGG_PRODUCTION_MODE cannot both be 1");
  if (isPublicDemoMode(env) && isProductionMode(env))
    missing.push("NESTEGG_PUBLIC_DEMO and NESTEGG_PRODUCTION_MODE cannot both be 1");
  if (isResearchCatalogueMode(env) && env.NESTEGG_ALLOW_DEV_MODERATION === "1")
    warnings.push("NESTEGG_ALLOW_DEV_MODERATION is set but ignored in staging/public demo mode");
  if (isProductionMode(env)) {
    for (const name of REQUIRED_PRODUCTION_ENV)
      if (!env[name]?.trim()) missing.push(name);
    if (env.NESTEGG_ALLOW_DEV_MODERATION === "1")
      warnings.push("NESTEGG_ALLOW_DEV_MODERATION is set but ignored in production mode");
  }
  if (!isResearchCatalogueMode(env) && env.NESTEGG_REPOSITORY === "postgres" && !env.DATABASE_URL?.trim())
    missing.push("DATABASE_URL");
  if (env.ROOST_PAYMENTS_ENABLED === "1" && !env.STRIPE_SECRET_KEY?.trim()) missing.push("STRIPE_SECRET_KEY");
  if (env.ROOST_PAYMENTS_ENABLED === "1" && !env.STRIPE_WEBHOOK_SECRET?.trim()) missing.push("STRIPE_WEBHOOK_SECRET");
  if (isResearchCatalogueMode(env) && (env.ROOST_ADS_ENABLED === "1" || env.ROOST_PROMOTIONS_ENABLED === "1" || env.ROOST_PAYMENTS_ENABLED === "1"))
    warnings.push("Monetisation switches are ignored in staging/public demo mode");
  if (env.NESTEGG_REPOSITORY && !["dev-json", "memory", "postgres"].includes(env.NESTEGG_REPOSITORY))
    warnings.push(`NESTEGG_REPOSITORY=${env.NESTEGG_REPOSITORY} is not a known adapter (dev-json|memory|postgres)`);
  return { ok: missing.length === 0, missing: [...new Set(missing)], warnings };
}

/** Throws with missing NAMES only (never values) in production mode. */
export function assertProductionEnv(env: EnvMap = process.env): void {
  const { ok, missing } = validateEnv(env);
  if (!ok)
    throw new Error(
      `Roost production mode is missing required environment variables: ${missing.join(", ")}. ` +
      "Set them in hosting secrets (see .env.example for names). Refusing to fall back to dev storage.",
    );
}

/** Switch-live readiness by subsystem. Booleans/names only, never values.
 *  Demo/staging always report not-live regardless of switches. */
export function launchReadiness(env: EnvMap = process.env) {
  const demo = isResearchCatalogueMode(env);
  const has = (...names: string[]) => names.every(n => Boolean(env[n]?.trim()));
  const money = monetisationState(env);
  return {
    mode: isPublicDemoMode(env) ? "public_demo" : isStagingMode(env) ? "staging"
      : isProductionMode(env) ? "production" : "development",
    database: !demo && has("DATABASE_URL"),
    auth: !demo && has("AUTH_SECRET", "SUPABASE_URL", "SUPABASE_ANON_KEY"),
    storage: !demo && has("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "STORAGE_BUCKET"),
    email: !demo && has("EMAIL_PROVIDER_API_KEY", "EMAIL_FROM"),
    payments: money.paymentsEnabled && has("STRIPE_WEBHOOK_SECRET"),
    ads: money.adsEnabled, promotions: money.promotionsEnabled,
    photoImport: photoImportEnabled(env),
    analytics: !demo && env.ROOST_ANALYTICS_ENABLED === "1",
    jobs: !demo && has("ROOST_CRON_SECRET"),
    missingForProduction: validateEnv({ ...env, NESTEGG_PRODUCTION_MODE: "1",
      NESTEGG_STAGING: undefined, NESTEGG_PUBLIC_DEMO: undefined }).missing,
  };
}
