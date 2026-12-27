import type { MetadataRoute } from "next";

/**
 * Crawlers are blocked everywhere except explicit production mode.
 * Staging, the public demo (NESTEGG_PUBLIC_DEMO=1) and local/dev runs are never
 * indexable; the X-Robots-Tag header in next.config.mjs says the same.
 */
export default function robots(): MetadataRoute.Robots {
  if (process.env.NESTEGG_PRODUCTION_MODE === "1" && process.env.NESTEGG_STAGING !== "1" &&
      process.env.NESTEGG_PUBLIC_DEMO !== "1")
    return { rules: { userAgent: "*", allow: "/" } };
  return { rules: { userAgent: "*", disallow: "/" } };
}
