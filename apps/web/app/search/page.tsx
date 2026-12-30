"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TYPE_LABELS, insertAdSlots, isNewSinceVisit, type ListingRecord, type ListingType, type PriceSampleItem } from "@roost/core";
import ListingCard from "../ListingCard";
import { CITIES, anchorBySlug, anchorsForCity, cityBySlug, type CitySlug } from "../anchors";

const DEFAULTS = { q: "", type: "any", max: "900", maxPt: "120", availableBy: "",
  minLease: "", household: "any", sort: "value", illustrative: false,
  moveIn: "", moveOut: "", furnished: false, ensuite: false, billsIncluded: false, maxHousehold: "" };

function SearchInner() {
  const params = useSearchParams();
  const [anchorSlug, setAnchorSlug] = useState(
    params.get("anchor") ?? params.get("campus") ??
    cityBySlug(params.get("city") ?? "melbourne").defaultAnchor);
  const anchor = anchorBySlug(anchorSlug); const campus = anchor.dataCampusSlug;
  const [city, setCity] = useState<CitySlug>(anchor.city);
  const [lastVisit, setLastVisit] = useState<string | null>(null);
  useEffect(() => {
    // New-since-last-visit is local only: read the previous visit for this
    // anchor, badge anything checked after it, then stamp this visit.
    try {
      const key = `roost-last-visit:${anchorSlug}`;
      const prev = localStorage.getItem(key);
      localStorage.setItem(key, new Date().toISOString());
      const raf = requestAnimationFrame(() => setLastVisit(prev));
      return () => cancelAnimationFrame(raf);
    } catch { /* storage unavailable: nothing badged new */ }
  }, [anchorSlug]);
  const [f, setF] = useState({ ...DEFAULTS, q: params.get("q") ?? "",
    type: params.get("type") || "any", max: params.get("max") || "900",
    availableBy: params.get("availableBy") ?? "", illustrative: params.get("illustrative") === "1",
    maxPt: params.get("maxPt") || "120", minLease: params.get("minLease") ?? "",
    household: params.get("household") || "any", maxHousehold: params.get("maxHousehold") ?? "",
    moveIn: params.get("moveIn") ?? "", furnished: params.get("furnished") === "1",
    ensuite: params.get("ensuite") === "1", billsIncluded: params.get("billsIncluded") === "1" });
  const [results, setResults] = useState<ListingRecord[]>([]);
  const [priceSample, setPriceSample] = useState<PriceSampleItem[]>([]);
  const [loaded, setLoaded] = useState(false); const [error, setError] = useState(false); const [filtersOpen, setFiltersOpen] = useState(false);
  const [publicDemo, setPublicDemo] = useState(false); const [adsEnabled,setAdsEnabled]=useState(false);
  useEffect(() => {
    const p = new URLSearchParams({ campus, city: cityBySlug(city).name });
    if (f.q) p.set("q", f.q);
    if (f.type !== "any") p.set("type", f.type);
    p.set("max", f.max);
    if (f.availableBy) p.set("availableBy", f.availableBy);
    if (f.minLease) p.set("minLease", f.minLease);
    if (f.household !== "any") p.set("household", f.household);
    if (f.maxHousehold) p.set("maxHousehold", f.maxHousehold);
    if (f.maxPt !== "120") p.set("maxPt", f.maxPt);
    p.set("sort", f.sort);
    if (f.illustrative) p.set("illustrative", "1");
    if (f.furnished) p.set("furnished", "1");
    if (f.ensuite) p.set("ensuite", "1");
    if (f.billsIncluded) p.set("billsIncluded", "1");
    const ctrl = new AbortController();
    fetch(`/api/listings?${p}`, { signal: ctrl.signal }).then(r => r.json())
      .then(d => { setError(false); setPublicDemo(Boolean(d.publicDemo)); setAdsEnabled(Boolean(d.monetisation?.adsEnabled)); setPriceSample(d.priceSample ?? []);
        setResults(d.listings ?? []); setLoaded(true); })
      .catch(e => { if (e?.name !== "AbortError") { setError(true); setLoaded(true); } });
    return () => ctrl.abort();
  }, [f, campus, city]);
  const set = (k: string, v: string | boolean) => setF(prev => ({ ...prev, [k]: v }));
  const chips: [string, string][] = [];
  if (f.q) chips.push(["q", `“${f.q}”`]);
  if (f.type !== "any") chips.push(["type", TYPE_LABELS[f.type as ListingType]]);
  if (f.max !== "900") chips.push(["max", `Under $${f.max}/wk`]);
  if (f.maxPt !== "120") chips.push(["maxPt", `PT under ${f.maxPt} min`]);
  if (f.availableBy) chips.push(["availableBy", `Available by ${f.availableBy}`]);
  if (f.minLease) chips.push(["minLease", `Lease ${f.minLease}+ wks`]);
  if (f.household !== "any") chips.push(["household", `Household ${f.household}`]);
  if (f.maxHousehold) chips.push(["maxHousehold", `Max ${f.maxHousehold} people`]);
  if (f.illustrative) chips.push(["illustrative", "Illustrative seed on"]);
  if (f.moveIn) chips.push(["moveIn", `Move in ${f.moveIn}`]);
  if (f.moveOut) chips.push(["moveOut", `Move out ${f.moveOut}`]);
  if (f.furnished) chips.push(["furnished", "Furnished only"]);
  if (f.ensuite) chips.push(["ensuite", "Ensuite only"]);
  if (f.billsIncluded) chips.push(["billsIncluded", "Bills included only"]);
  const clearChip = (k: string) =>
    set(k, typeof DEFAULTS[k as keyof typeof DEFAULTS] === "boolean" ? false
      : DEFAULTS[k as keyof typeof DEFAULTS] as string);
  const illustrativeCount = results.filter(l => l.illustrative).length;
  const realCount = results.filter(l => l.observationKind === "public_source").length;
  const newCount = results.filter(l => isNewSinceVisit(l, lastVisit)).length;
  return (
    <section className="results searchLayout searchPage">
      <aside className="filterRail">
        <div className="railHead"><button type="button" className="filtersToggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>Filters{chips.length ? ` (${chips.length} on)` : ""}</button>
          {chips.length > 0 && <button type="button" className="linkBtn" onClick={() => setF(DEFAULTS)}>Clear all ({chips.length})</button>}
        </div>
        <form className={filtersOpen ? "railForm open" : "railForm"} onSubmit={e => e.preventDefault()}>
          <label>City<select value={city} onChange={e => {
            const c = cityBySlug(e.target.value);
            setCity(c.slug); setAnchorSlug(c.defaultAnchor);
          }}>{CITIES.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
          <label>Near<select value={anchorSlug} onChange={e => setAnchorSlug(e.target.value)}>
            {anchorsForCity(city).map(a => <option key={a.slug} value={a.slug}>{a.name}</option>)}
          </select></label>
          {anchor.note && <p className="muted small">{anchor.note}</p>}
          <label>Search suburb or stop<input value={f.q} onChange={e => set("q", e.target.value)} placeholder="e.g. Clayton" /></label>
          <label>Listing type<select value={f.type} onChange={e => set("type", e.target.value)}>
            <option value="any">All types</option>
            {Object.entries(TYPE_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select></label>
          <label>Max true cost: ${f.max}/week
            <input type="range" min="200" max="900" step="10" value={f.max} onChange={e => set("max", e.target.value)} /></label>
          <label>Max PT to anchor: {f.maxPt} min
            <input type="range" min="10" max="120" step="5" value={f.maxPt} onChange={e => set("maxPt", e.target.value)} /></label>
          <details className="moreFilters" open={Boolean(f.moveIn || f.moveOut)}>
            <summary>Refine: dates, lease, household</summary>
            <label>Move-in date<input type="date" value={f.moveIn}
              onChange={e => set("moveIn", e.target.value)} /></label>
            <label>Move-out date<input type="date" value={f.moveOut} min={f.moveIn || undefined}
              onChange={e => set("moveOut", e.target.value)} /></label>
            <p className="muted small">Cards label date fit from stated availability and
              minimum stay. Unknown dates are labelled unclear, never guessed.</p>
            <label>Available by (must state a date)<input type="date" value={f.availableBy} onChange={e => set("availableBy", e.target.value)} /></label>
            <label>Min lease (weeks)<input type="number" value={f.minLease} onChange={e => set("minLease", e.target.value)} /></label>
            <label>Max people in household<input type="number" min="1" max="20" value={f.maxHousehold} onChange={e => set("maxHousehold", e.target.value)} placeholder="Any" /></label>
            <label>Household mix<select value={f.household} onChange={e => set("household", e.target.value)}>
              <option value="any">Any</option><option value="M+F">M+F</option><option value="F">F</option><option value="M">M</option></select></label>
            <p className="muted small"><strong>Must-haves (dealbreakers).</strong> A place that
              does not state the must-have is hidden — unknown never passes.</p>
            <label className="check"><input type="checkbox" checked={f.furnished}
              onChange={e => set("furnished", e.target.checked)} /> Furnished only</label>
            <label className="check"><input type="checkbox" checked={f.ensuite}
              onChange={e => set("ensuite", e.target.checked)} /> Ensuite only</label>
            <label className="check"><input type="checkbox" checked={f.billsIncluded}
              onChange={e => set("billsIncluded", e.target.checked)} /> Bills included only</label>
            {!publicDemo && <label className="check"><input type="checkbox" checked={f.illustrative}
              onChange={e => set("illustrative", e.target.checked)} /> Show illustrative seed (dev only)</label>}
          </details>
          <p className="muted small">Best value = true weekly cost + $2 per PT minute. True cost adds estimated bills.
            PT times are estimates (fixture corridors at Clayton, rough distance elsewhere), not live PTV data.</p>
        </form>
      </aside>
      <div className="resultsMain">
        <div className="resultsHead">
          <p className="resultsCount">{results.length} unexpired place{results.length === 1 ? "" : "s"} near {anchor.name}
            <span className="muted"> within ${f.max}/wk true cost · PT ≤ {f.maxPt} min</span>
            <span className="muted"> · {realCount} {publicDemo ? "research listings, not poster-confirmed" : "real-source"} · checked + recheck-by on every card · expired hidden{illustrativeCount ? ` · ${illustrativeCount} illustrative, not live` : ""}</span></p>
          <label className="sortLabel">Sort <select value={f.sort} onChange={e => set("sort", e.target.value)}>
            <option value="value">Best value (cost + commute)</option>
            <option value="cost">True weekly cost, low first</option>
            <option value="pt">PT time to anchor, fastest first</option>
            <option value="freshest">Freshest first</option></select></label>
        </div>
        {newCount > 0 && <p className="newBanner" role="status">{newCount} place{newCount === 1 ? "" : "s"} checked
          since your last visit to {anchor.name} — badged “New since your last visit” below.
          (Tracked only in this browser.)</p>}
        {chips.length > 0 && (
          <div className="chips">{chips.map(([k, label]) => (
            <button key={k} type="button" onClick={() => clearChip(k)}>{label} ×</button>))}
            <button type="button" className="linkBtn" onClick={() => setF(DEFAULTS)}>Clear all</button>
          </div>)}
        {publicDemo && anchorSlug !== "monash-clayton" && <p className="muted small">Demo focus is Monash Clayton first;
          other anchors are research coverage, not equal liquidity. <button type="button" className="linkBtn"
          onClick={() => { setCity("melbourne"); setAnchorSlug("monash-clayton"); }}>Back to Monash Clayton</button></p>}
        <h2 className="organicHead">All rooms</h2><div className="grid">
          {(adsEnabled && !publicDemo ? insertAdSlots(results, results.slice(0,1)) : results.map(item=>({kind:"organic" as const,item}))).map((slot,i) =>
            slot.kind === "ad" ? (
              <ListingCard key={`ad-${slot.slot}-${i}`} listing={slot.item} sample={priceSample} campusSlug={campus} anchorSlug={anchorSlug} promoted moveIn={f.moveIn||undefined} moveOut={f.moveOut||undefined} />) : (
              <ListingCard key={slot.item.id} listing={slot.item} sample={priceSample} campusSlug={campus} anchorSlug={anchorSlug}
                isNew={isNewSinceVisit(slot.item, lastVisit)}
                moveIn={f.moveIn || undefined} moveOut={f.moveOut || undefined} />))}
        </div>
        {error && <p className="warn" role="alert">Could not load places. Check your connection and try again.</p>}
        {loaded && !error && results.length === 0 && (
          <div className="emptyState"><h2>No places match those filters.</h2>
            <p className="muted">Try a wider budget or PT time{publicDemo
              ? ", or browse Monash Clayton — expired research listings are hidden until rechecked."
              : ", post a room, or add a room-wanted post."}</p>
            <button type="button" className="primaryBtn" onClick={() => setF(DEFAULTS)}>Clear all filters</button>
          </div>)}
      </div>
    </section>
  );
}
export default function SearchPage() { return <Suspense><SearchInner /></Suspense>; }
