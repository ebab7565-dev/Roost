import { observationCatalogue } from "../data";
import { heatmapData } from "../../lib/heatmap";
import { isPublicDemoMode, monetisationState } from "../../lib/env";
export const dynamic = "force-dynamic";

/** Operator dashboard (aggregate only, no contact details, no outreach).
 *  Permission status is honest: every research source is research-only
 *  until a partner feed, consented relay or direct post grants supply. */
export default function OperatorPage() {
  const heat = heatmapData();
  const money = monetisationState();
  const bySource = new Map<string, number>();
  for (const o of observationCatalogue) bySource.set(o.sourceName, (bySource.get(o.sourceName) ?? 0) + 1);
  const sources = [...bySource.entries()].sort((a, b) => b[1] - a[1]);
  const confidence = new Map<string, number>();
  for (const o of observationCatalogue) confidence.set(o.confidence, (confidence.get(o.confidence) ?? 0) + 1);
  return (<section className="results">
    <h1 className="pageTitle">Operator dashboard</h1>
    <p className="muted">Aggregate catalogue + permission status only. No poster contact details,
      no outreach is sent from Roost, and this demo stays read-only.</p>
    <div className="tableWrap"><table className="compareTable">
      <thead><tr><th>Measure</th><th>Now</th></tr></thead><tbody>
        <tr><td>Research catalogue</td><td>{observationCatalogue.length} places checked 27–28 Dec 2026 · {heat.pins.length} unexpired · {heat.excludedExpired} expired hidden</td></tr>
        <tr><td>Publishable consented supply</td><td>0 — permission not granted by any source yet</td></tr>
        <tr><td>Pins</td><td>{heat.exactPins} exact-address · {heat.suburbPins} approximate suburb</td></tr>
        <tr><td>Confidence</td><td>{[...confidence.entries()].map(([k, v]) => `${k} ${v}`).join(" · ")}</td></tr>
        <tr><td>Public demo</td><td>{isPublicDemoMode() ? "on — write APIs return 403, noindex" : "off"}</td></tr>
        <tr><td>Monetisation</td><td>ads {String(money.adsEnabled)} · promotions {String(money.promotionsEnabled)} · payments {String(money.paymentsEnabled)}</td></tr>
        <tr><td>Accounts / DB / storage / email</td><td>code + migrations ready, hosted services not approved or switched on</td></tr>
        <tr><td>Moderation</td><td>listing, wanted, reply and photo queues built; dev-gated until moderator auth exists</td></tr>
      </tbody></table></div>
    <h2>Cities</h2>
    <div className="tableWrap"><table className="compareTable">
      <thead><tr><th>City</th><th>Unexpired listings</th><th>Suburbs</th><th>Median rent/week</th><th>Range</th></tr></thead>
      <tbody>{heat.cities.map(c => <tr key={c.city}><td>{c.city}</td><td>{c.n}</td>
        <td>{c.suburbs}</td><td>${c.median}</td><td>${c.min}–${c.max}</td></tr>)}</tbody></table></div>
    <h2>Source permission status ({sources.length} sources)</h2>
    <p className="muted">Status for every source below: <strong>research only — permission not granted</strong>.
      Facts + source link + checked date in the labelled demo; no copied photos/copy/contact details.
      Publishable supply requires a partner feed/licence, consented relay, or direct post — none arranged yet.</p>
    <div className="tableWrap"><table className="compareTable">
      <thead><tr><th>Source</th><th>Research listings</th><th>Permission status</th><th>Next lawful route</th></tr></thead>
      <tbody>{sources.map(([name, n]) => <tr key={name}><td>{name}</td><td>{n}</td>
        <td>Research only — not publishable supply</td>
        <td>Partner feed / consented relay / direct post</td></tr>)}</tbody></table></div>
  </section>);
}
