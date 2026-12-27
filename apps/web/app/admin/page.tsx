import observations from "../observations.json";
import refreshLog from "../refresh-log.json";
export const dynamic = "force-dynamic";
/** Staging catalogue admin: sources, checked dates, confidence, refresh log.
 *  Hidden in production and public demo modes; private staging only. */
export default function AdminPage() {
  if (process.env.NESTEGG_PRODUCTION_MODE === "1" || process.env.NESTEGG_PUBLIC_DEMO === "1" ||
      process.env.NESTEGG_STAGING !== "1")
    return <section className="results"><h1>Not available</h1></section>;
  const obs = observations as { title: string; suburb: string; rentPerWeek: number;
    campusSlugs?: string[]; sourceName: string; sourceUrl: string; checkedAt: string; confidence: string;
    listedAddress?: string; addressPrecision?: string }[];
  const exactPins = obs.filter(o => o.addressPrecision === "exact" && o.listedAddress).length;
  const streetPins = obs.filter(o => o.addressPrecision === "street" && o.listedAddress).length;
  const CAMPUSES: [string, string][] = [["monash-clayton","Monash Clayton"],["monash-caulfield","Monash Caulfield"],
    ["unimelb-parkville","UniMelb Parkville"],["rmit-city","RMIT City"],["deakin-burwood","Deakin Burwood"],
    ["latrobe-bundoora","La Trobe Bundoora"],["swinburne-hawthorn","Swinburne Hawthorn"]];
  const median = (xs: number[]) => { const v = [...xs].sort((a,b) => a-b); const m = Math.floor(v.length/2);
    return v.length ? (v.length % 2 ? v[m]! : (v[m-1]! + v[m]!) / 2) : 0; };
  const perCampus = CAMPUSES.map(([slug, name]) => {
    const rows = obs.filter(o => (o.campusSlugs ?? ["monash-clayton"]).includes(slug));
    return { slug, name, count: rows.length, medianRent: median(rows.map(o => o.rentPerWeek)) };
  });
  const log = refreshLog as { at: string; imported: number; catalogue: number;
    changes: { key: string; field: string; from: unknown; to: unknown }[] }[];
  return (
    <section className="results">
      <h1>Listings catalogue (staging)</h1>
      <p className="muted">{obs.length} real-source observations · refresh via
        <code> node scripts/refresh-listings.mjs &lt;file.json|csv&gt;</code> ·
        stale dropped after 21 days, demoted after 7 · see docs/listings-refresh.md</p>
      <div className="tableWrap"><table className="compareTable">
        <thead><tr><th>Campus</th><th>Listings serving it</th><th>Median rent/week</th></tr></thead>
        <tbody>{perCampus.map(c => (
          <tr key={c.slug}><td>{c.name}</td><td>{c.count}</td><td>${c.medianRent}</td></tr>))}
        </tbody></table></div>
      <p className="muted small">A place can serve two campuses, so campus counts sum to more than {obs.length}.</p>
      <h2>Photos and map pins</h2>
      <p className="muted">Listing photos are never scraped, copied or hotlinked from Flatmates, REA, Domain,
        Gumtree or Facebook. Cards show licensed suburb photography labelled illustrative until rights-cleared
        photos arrive via direct poster upload, consented relay attestation, partner feed licence, or manual
        admin import with a rights record. Imported photos wait in the photo moderation queue on the Moderate
        page; only approved photos render, cover first. See docs/photo-importer.md.</p>
      <p className="muted">Address audit (publicly listed, research-filled 2026-12-27): {exactPins} exact-address pins, {streetPins} street pins,{" "}
        {obs.length - exactPins - streetPins} suburb-approximate pins. Exact pins require the address as
        publicly listed plus coordinates and a geocode source; exact addresses are never inferred.</p>
      {obs.map((o, i) => (
        <article key={i} className="previewBox">
          <h3>{o.title}</h3>
          <p>{o.suburb} · {(o.campusSlugs ?? ["monash-clayton"]).join(", ")} · ${o.rentPerWeek}/week ·{" "}
            <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer">{o.sourceName} ↗</a> · checked {o.checkedAt.slice(0,10)} ·
            {" "}{o.confidence} confidence · <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer">{o.sourceUrl} ↗</a></p>
        </article>
      ))}
      <h2>Refresh log</h2>
      {log.length === 0 && <p className="muted">No refreshes logged yet.</p>}
      {[...log].reverse().map((entry, i) => (
        <p key={i} className="muted">{entry.at} · imported {entry.imported} · catalogue {entry.catalogue} ·
          {" "}{entry.changes.length} changes{entry.changes.map(c =>
            ` · ${c.field} ${String(c.from)} → ${String(c.to)}`).join("")}</p>
      ))}
    </section>
  );
}
