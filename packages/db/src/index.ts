export const campuses = [
  { slug:"monash-clayton", university:"Monash University", name:"Monash Clayton", suburb:"Clayton", lat:-37.9105, lng:145.1347 },
  { slug:"monash-caulfield", university:"Monash University", name:"Monash Caulfield", suburb:"Caulfield East", lat:-37.877, lng:145.045 },
  { slug:"unimelb-parkville", university:"University of Melbourne", name:"UniMelb Parkville", suburb:"Parkville", lat:-37.798, lng:144.96 },
  { slug:"rmit-city", university:"RMIT University", name:"RMIT City", suburb:"Melbourne CBD", lat:-37.808, lng:144.963 },
  { slug:"deakin-burwood", university:"Deakin University", name:"Deakin Burwood", suburb:"Burwood", lat:-37.847, lng:145.115 },
  { slug:"latrobe-bundoora", university:"La Trobe University", name:"La Trobe Bundoora", suburb:"Bundoora", lat:-37.721, lng:145.048 },
  { slug:"swinburne-hawthorn", university:"Swinburne University", name:"Swinburne Hawthorn", suburb:"Hawthorn", lat:-37.822, lng:145.039 },
] as const;
export const tables = ["users","profiles","campuses","suburbs","stops","sources","raw_observations","listings","listing_sources","photos","shortlists","saved_searches","alert_consents","wanted_posts","enquiries","reports","moderation_actions","audit_log","partners","partner_feeds","feed_runs","commute_cache"] as const;

/**
 * Migration-set validation (no database needed). A hosted launch must not
 * discover at deploy time that a migration is missing, out of order, or that
 * RLS was never enabled on a table. `npm run check:migrations` runs the same
 * checks over the files on disk; packages/db/src/migrations.test.ts covers
 * this function against the real files.
 */
export interface MigrationFile { name: string; content: string; }

export function migrationNumber(name: string): number | undefined {
  const m = /^(\d{4})_[a-z0-9_]+\.sql$/.exec(name);
  return m ? Number(m[1]) : undefined;
}

/** Tables that must have RLS enabled somewhere in the migration set. */
export const RLS_REQUIRED_TABLES = [
  "campuses", "users", "sources", "raw_observations", "listings", "photos",
  "shortlists", "saved_searches", "alert_consents", "wanted_posts", "reports",
  "moderation_actions", "audit_log", "partners", "partner_feeds", "feed_runs",
  "commute_cache", "poster_contacts", "enquiries", "reconfirm_tokens",
  "profiles", "wanted_replies", "promotions", "ad_bids", "ad_impressions",
  "alert_subscriptions", "shortlist_shares", "source_permissions",
  "price_observations", "checklist_progress", "photo_audit_events",
  "email_outbox", "relay_threads", "relay_messages", "payment_events", "analytics_events",
] as const;

function rlsEnabledTables(sql: string): Set<string> {
  const enabled = new Set<string>();
  // Direct: alter table X enable row level security
  for (const m of sql.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?"?(\w+)"?\s+enable\s+row\s+level\s+security/gi))
    if (m[1]) enabled.add(m[1].toLowerCase());
  // Loop form used in 0002/0003: foreach t in array['a','b',...] loop execute
  // format('alter table %I enable row level security', t)
  if (/enable\s+row\s+level\s+security/i.test(sql)) {
    for (const block of sql.matchAll(/array\s*\[([^\]]+)\]/gi)) {
      for (const name of (block[1] ?? "").matchAll(/'(\w+)'/g))
        if (name[1]) enabled.add(name[1].toLowerCase());
    }
  }
  return enabled;
}

export function validateMigrationSet(files: MigrationFile[]): string[] {
  const errors: string[] = [];
  if (!files.length) return ["migrations_missing"];
  const numbered = files.map(f => ({ ...f, n: migrationNumber(f.name) }));
  for (const f of numbered) if (f.n === undefined) errors.push(`migration_bad_name:${f.name}`);
  const nums = numbered.map(f => f.n).filter((n): n is number => n !== undefined).sort((a, b) => a - b);
  if (new Set(nums).size !== nums.length) errors.push("migration_duplicate_numbers");
  nums.forEach((n, i) => { if (n !== i + 1) errors.push(`migration_gap_or_out_of_order:expected_${i + 1}_got_${n}`); });
  const allSql = files.map(f => f.content).join("\n");
  const rls = rlsEnabledTables(allSql);
  for (const t of RLS_REQUIRED_TABLES) if (!rls.has(t)) errors.push(`rls_not_enabled:${t}`);
  // Invariants that must survive every future migration edit:
  if (!/private_capture/.test(allSql) || !/status\s*<>\s*'published'\s+or\s+rights_status\s*<>\s*'private_capture'/.test(allSql))
    errors.push("private_capture_publish_check_missing");
  if (!/wanted_posts/.test(allSql)) errors.push("wanted_posts_table_missing");
  // Commented-out RLS does not count: strip line comments before checking
  // that at least one real enable statement exists.
  const uncommented = allSql.split("\n").filter(l => !l.trim().startsWith("--")).join("\n");
  if (!/enable\s+row\s+level\s+security/i.test(uncommented)) errors.push("rls_enable_statement_missing");
  return [...new Set(errors)];
}
