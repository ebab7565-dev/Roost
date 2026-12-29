#!/usr/bin/env node
/**
 * Migration check (no database needed): files exist, are numbered in order
 * with no gaps/duplicates, enable RLS on every required table, and keep the
 * private_capture publish invariant. Mirrors validateMigrationSet in
 * packages/db/src/index.ts (plain Node cannot import the TS source in CI).
 * Usage: npm run check:migrations
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "packages", "db", "migrations");
const RLS_REQUIRED = [
  "campuses", "users", "sources", "raw_observations", "listings", "photos",
  "shortlists", "saved_searches", "alert_consents", "wanted_posts", "reports",
  "moderation_actions", "audit_log", "partners", "partner_feeds", "feed_runs",
  "commute_cache", "poster_contacts", "enquiries", "reconfirm_tokens",
  "profiles", "wanted_replies", "promotions", "ad_bids", "ad_impressions",
  "alert_subscriptions", "shortlist_shares", "source_permissions",
  "price_observations", "checklist_progress", "photo_audit_events",
  "email_outbox", "relay_threads", "relay_messages", "payment_events", "analytics_events",
];

const names = readdirSync(dir).filter(n => n.endsWith(".sql")).sort();
const errors = [];
if (!names.length) errors.push("migrations_missing");
names.forEach((name, i) => {
  const m = /^(\d{4})_[a-z0-9_]+\.sql$/.exec(name);
  if (!m) errors.push(`migration_bad_name:${name}`);
  else if (Number(m[1]) !== i + 1) errors.push(`migration_gap_or_out_of_order:expected_${i + 1}_got_${m[1]}`);
});
const sql = names.map(n => readFileSync(join(dir, n), "utf8")).join("\n");
const uncommented = sql.split("\n").filter(l => !l.trim().startsWith("--")).join("\n");
if (!/enable\s+row\s+level\s+security/i.test(uncommented)) errors.push("rls_enable_statement_missing");
const enabled = new Set();
for (const m of uncommented.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?"?(\w+)"?\s+enable\s+row\s+level\s+security/gi))
  enabled.add(m[1].toLowerCase());
if (/enable\s+row\s+level\s+security/i.test(uncommented))
  for (const block of uncommented.matchAll(/array\s*\[([^\]]+)\]/gi))
    for (const name of block[1].matchAll(/'(\w+)'/g)) enabled.add(name[1].toLowerCase());
for (const t of RLS_REQUIRED) if (!enabled.has(t)) errors.push(`rls_not_enabled:${t}`);
if (!/status\s*<>\s*'published'\s+or\s+rights_status\s*<>\s*'private_capture'/.test(sql))
  errors.push("private_capture_publish_check_missing");

if (errors.length) {
  console.error(`check-migrations FAILED (${names.length} files):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`check-migrations OK: ${names.join(", ")} — ordered, RLS enabled on ${RLS_REQUIRED.length} tables, private_capture invariant present.`);
