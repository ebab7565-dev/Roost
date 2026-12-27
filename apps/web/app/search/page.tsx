"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TYPE_LABELS, type ListingRecord, type ListingType, type PriceSampleItem } from "@roost/core";
import ListingCard from "../ListingCard";
import { anchorBySlug } from "../anchors";

const DEFAULTS = { q: "", type: "any", max: "900", maxPt: "120", availableBy: "",
  minLease: "", household: "any", sort: "value", illustrative: false,
  moveIn: "", moveOut: "" };

function SearchInner() {
  const params = useSearchParams();
  const anchor = anchorBySlug(params.get("anchor") ?? params.get("campus") ?? "monash-clayton"); const campus = anchor.dataCampusSlug;
  const [f, setF] = useState({ ...DEFAULTS, q: params.get("q") ?? "",
    type: params.get("type") || "any", max: params.get("max") || "900",
    availableBy: params.get("availableBy") ?? "", illustrative: params.get("illustrative") === "1" });
  const [results, setResults] = useState<ListingRecord[]>([]);
  const [priceSample, setPriceSample] = useState<PriceSampleItem[]>([]);
  const [loaded, setLoaded] = useState(false); const [error, setError] = useState(false); const [filtersOpen, setFiltersOpen] = useState(false);
  const [publicDemo, setPublicDemo] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams({ campus });
    if (f.q) p.set("q", f.q);
    if (f.type !== "any") p.set("type", f.type);
    p.set("max", f.max);
    if (f.availableBy) p.set("availableBy", f.availableBy);
    if (f.minLease) p.set("minLease", f.minLease);
    if (f.household !== "any") p.set("household", f.household);
    p.set("sort", f.sort);
    if (f.illustrative) p.set("illustrative", "1");
    const ctrl = new AbortController();
    fetch(`/api/listings?${p}`, { signal: ctrl.signal }).then(r => r.json())
      .then(d => { setError(false); setPublicDemo(Boolean(d.publicDemo)); setPriceSample(d.priceSample ?? []);
        setResults((d.listings ?? []).filter((l: ListingRecord) =>
        (l.ptMinutes ?? 45) <= Number(f.maxPt))); setLoaded(true); })
      .catch(e => { if (e?.name !== "AbortError") { setError(true); setLoaded(true); } });
    return () => ctrl.abort();
  }, [f, campus]);
  const set = (k: string, v: string | boolean) => setF(prev => ({ ...prev, [k]: v }));
  const chips: [string, string][] = [];
  if (f.q) chips.push(["q", `“${f.q}”`]);
  if (f.type !== "any") chips.push(["type", TYPE_LABELS[f.type as ListingType]]);
  if (f.max !== "900") chips.push(["max", `Under $${f.max}/wk`]);
  if (f.maxPt !== "120") chips.push(["maxPt", `PT under ${f.maxPt} min`]);
  if (f.availableBy) chips.push(["availableBy", `Available by ${f.availableBy}`]);
  if (f.minLease) chips.push(["minLease", `Lease ${f.minLease}+ wks`]);
  if (f.household !== "any") chips.push(["household", `Household ${f.household}`]);
  if (f.illustrative) chips.push(["illustrative", "Illustrative seed on"]);
  if (f.moveIn) chips.push(["moveIn", `Move in ${f.moveIn}`]);
  if (f.moveOut) chips.push(["moveOut", `Move out ${f.moveOut}`]);
  const clearChip = (k: string) =>
    set(k, k === "illustrative" ? false : DEFAULTS[k as keyof typeof DEFAULTS]);
  const illustrativeCount = results.filter(l => l.illustrative).length;
  const realCount = results.filter(l => l.observationKind === "public_source").length;
  return (
    <section className="results searchLayout">
      <aside className="filterRail">
        <div className="railHead"><button type="button" className="filtersToggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>Filters{chips.length ? ` (${chips.length} on)` : ""}</button>
          {chips.length > 0 && <button type="button" className="linkBtn" onClick={() => setF(DEFAULTS)}>Clear all ({chips.length})</button>}
        </div>
        <form className={filtersOpen ? "railForm open" : "railForm"} onSubmit={e => e.preventDefault()}>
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
            <label>Available by<input type="date" value={f.availableBy} onChange={e => set("availableBy", e.target.value)} /></label>
            <label>Min lease (weeks)<input type="number" value={f.minLease} onChange={e => set("minLease", e.target.value)} /></label>
            <label>Household<select value={f.household} onChange={e => set("household", e.target.value)}>
              <option value="any">Any</option><option value="M+F">M+F</option><option value="F">F</option><option value="M">M</option></select></label>
            <label className="check"><input type="checkbox" checked={f.illustrative}
              onChange={e => set("illustrative", e.target.checked)} /> Show illustrative seed (dev only)</label>
          </details>
          <p className="muted small">Best value = true weekly cost + $2 per PT minute. True cost adds estimated bills.
            PT times are estimates (fixture corridors at Clayton, rough distance elsewhere), not live PTV data.</p>
        </form>
      </aside>
      <div className="resultsMain">
        <div className="resultsHead">
          <p className="resultsCount">{results.length} place{results.length === 1 ? "" : "s"} near {anchor.name}
            <span className="muted"> · {realCount} {publicDemo ? "research observations" : "real-source"}, checked dates on cards{illustrativeCount ? ` · ${illustrativeCount} illustrative, not live` : ""}</span></p>
          <label className="sortLabel">Sort <select value={f.sort} onChange={e => set("sort", e.target.value)}>
            <option value="value">Best value (cost + commute)</option>
            <option value="cost">True weekly cost, low first</option>
            <option value="pt">PT time to anchor, fastest first</option>
            <option value="freshest">Freshest first</option></select></label>
        </div>
        {chips.length > 0 && (
          <div className="chips">{chips.map(([k, label]) => (
            <button key={k} type="button" onClick={() => clearChip(k)}>{label} ×</button>))}
            <button type="button" className="linkBtn" onClick={() => setF(DEFAULTS)}>Clear all</button>
          </div>)}
        {!publicDemo && results.length>2 && <section className="promotedSection" aria-label="Promoted listings"><h2>Promoted</h2><p className="muted small">Paid placement prototype — flat $9.99 for 7 days, no payment taken yet. Promoted is labelled, fenced from organic ranking, and never bypasses your filters or quality checks.</p><div className="grid"><ListingCard listing={results[0]!} sample={priceSample} campusSlug={campus} moveIn={f.moveIn||undefined} moveOut={f.moveOut||undefined} /></div></section>}
        <h2 className="organicHead">All rooms</h2><div className="grid">{results.slice(!publicDemo && results.length>2?1:0).map(l => (
          <ListingCard key={l.id} listing={l} sample={priceSample} campusSlug={campus}
            moveIn={f.moveIn || undefined} moveOut={f.moveOut || undefined} />))}</div>
        {error && <p className="warn" role="alert">Could not load places. Check your connection and try again.</p>}
        {loaded && !error && results.length === 0 && (
          <div className="emptyState"><h2>No places match those filters.</h2>
            <p className="muted">Try a wider budget or PT time, post a room, or add a room-wanted post.</p>
            <button type="button" className="primaryBtn" onClick={() => setF(DEFAULTS)}>Clear all filters</button>
          </div>)}
      </div>
    </section>
  );
}
export default function SearchPage() { return <Suspense><SearchInner /></Suspense>; }
