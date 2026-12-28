#!/usr/bin/env node
/** Manual listings refresh: merge a JSON/CSV observation batch into the
 *  staging catalogue. Dedupe by source URL (newest check wins), log
 *  price/availability changes, drop stale >21 days. See docs/listings-refresh.md. */
import { readFileSync, writeFileSync } from "node:fs";
const [input] = process.argv.slice(2);
if (!input) { console.error("Usage: node scripts/refresh-listings.mjs <observations.json|csv>"); process.exit(2); }
const cataloguePath = "apps/web/app/observations.json";
const logPath = "apps/web/app/refresh-log.json";
const existing = JSON.parse(readFileSync(cataloguePath, "utf8"));
let incoming;
if (input.endsWith(".csv")) {
  const [header, ...rows] = readFileSync(input, "utf8").trim().split(/\r?\n/);
  const cols = header.split(",").map(c => c.trim());
  incoming = rows.filter(Boolean).map(r => Object.fromEntries(cols.map((c,i) => [c, r.split(",")[i]?.trim() ?? ""])))
    .map(r => ({ ...r, rentPerWeek: Number(r.rentPerWeek) }));
} else incoming = JSON.parse(readFileSync(input, "utf8"));
const key = o => { const id = `${o.title ?? ""}|${o.listedAddress ?? o.address ?? ""}`.toLowerCase().replace(/\s+/g," ").trim(); try { const u = new URL(o.sourceUrl); return `${u.hostname}${u.pathname}|${id}`.toLowerCase().replace(/\/$/,""); } catch { return `${o.sourceUrl}|${id}`; } };
const contact = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\+?61[\s-]?4\d{2}|04\d{2})[\s-]?\d{3}[\s-]?\d{3}/i;
const valid = o => /^https:\/\//.test(o.sourceUrl ?? "") && Number(o.rentPerWeek) > 0 &&
  Number.isFinite(Date.parse(o.checkedAt)) && Date.parse(o.checkedAt) <= Date.now() + 86_400_000 &&
  !contact.test(JSON.stringify(o));
incoming = incoming.filter(valid).map(o => {
  const listedAddress = o.listedAddress ?? o.address ?? null;
  const rest = { ...o }; delete rest.address;
  return { ...rest, listedAddress,
    addressPrecision: o.latitude != null && o.longitude != null ? (o.addressPrecision ?? "exact")
      : listedAddress ? "street" : "suburb" };
});
const prev = new Map(existing.map(o => [key(o), o]));
const changes = [];
for (const o of incoming) {
  const p = prev.get(key(o));
  if (p && p.checkedAt < o.checkedAt) for (const f of ["rentPerWeek","availableFrom","billsIncluded","bond","leaseWeeks"])
    if (p[f] !== o[f]) changes.push({ key: key(o), field: f, from: p[f] ?? null, to: o[f] ?? null, at: o.checkedAt });
}
const confRank = { high: 3, medium: 2, low: 1 };
// Newest check wins; confidence breaks ties; campusSlugs unioned.
const merged = new Map();
for (const o of [...incoming, ...existing].sort((a, b) =>
  String(b.checkedAt).localeCompare(String(a.checkedAt)) ||
  (confRank[b.confidence] ?? 0) - (confRank[a.confidence] ?? 0))) {
  const k = key(o); const kept = merged.get(k);
  if (!kept) merged.set(k, { ...o, campusSlugs: o.campusSlugs ?? ["monash-clayton"] });
  else kept.campusSlugs = [...new Set([...kept.campusSlugs, ...(o.campusSlugs ?? ["monash-clayton"])])];
}
const cutoff = Date.now() - 21 * 86_400_000;
const catalogue = [...merged.values()].filter(o => new Date(o.checkedAt).getTime() >= cutoff)
  .sort((a,b) => a.rentPerWeek - b.rentPerWeek);
writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2) + "\n");
const log = JSON.parse(readFileSync(logPath, "utf8"));
log.push({ at: new Date().toISOString(), imported: incoming.length, catalogue: catalogue.length, changes });
writeFileSync(logPath, JSON.stringify(log, null, 2) + "\n");
console.log(`Catalogue: ${catalogue.length} listings (${incoming.length} imported, ${changes.length} changes logged)`);
