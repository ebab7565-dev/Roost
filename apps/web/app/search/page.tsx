"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TYPE_LABELS, insertAdSlots, isNewSinceVisit, type ListingRecord, type ListingType, type PriceSampleItem } from "@roost/core";
import ListingCard from "../ListingCard";
import SearchMap from "./SearchMap";
import { CITIES, anchorBySlug, anchorsForCity, cityBySlug, type CitySlug } from "../anchors";
import { SEARCH_PAGE_SIZE, nextVisibleCount, showingLabel, visibleResults } from "../../lib/search-pagination";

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
  const [mobileView, setMobileView] = useState<"list"|"map">("list");
  const [visibleCount, setVisibleCount] = useState(SEARCH_PAGE_SIZE);
  // Any filter, city or anchor change starts again at the first 24,
  // so the map never carries pins from a previous result set.
  // (Adjusting state during render when inputs change, per React docs.)
  const filterKey = JSON.stringify([f, campus, city]);
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setVisibleCount(SEARCH_PAGE_SIZE);
  }
  const focusCard = (id: string) => { setMobileView("list"); requestAnimationFrame(() => { const el = document.querySelector(`[data-listing-id="${CSS.escape(id)}"]`); el?.scrollIntoView({behavior:"smooth",block:"center"}); el?.classList.add("pinFlash"); setTimeout(()=>el?.classList.remove("pinFlash"),1600); }); };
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
  const shown = visibleResults(results, visibleCount);
  const newCount = shown.filter(l => isNewSinceVisit(l, lastVisit)).length;
  return (
    <section className="results searchPage splitSearch">
      <div className="chipBar" role="group" aria-label="Quick filters">
        <button type="button" className="chipBtn chipFilters" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>
          Filters{chips.length ? ` (${chips.length})` : ""}</button>
        <button type="button" className={f.furnished ? "chipBtn active" : "chipBtn"} aria-pressed={f.furnished} onClick={() => set("furnished", !f.furnished)}>Furnished</button>
        <button type="button" className={f.ensuite ? "chipBtn active" : "chipBtn"} aria-pressed={f.ensuite} onClick={() => set("ensuite", !f.ensuite)}>Ensuite</button>
        <button type="button" className={f.billsIncluded ? "chipBtn active" : "chipBtn"} aria-pressed={f.billsIncluded} onClick={() => set("billsIncluded", !f.billsIncluded)}>Bills included</button>
        <button type="button" className={f.max === "300" ? "chipBtn active" : "chipBtn"} aria-pressed={f.max === "300"} onClick={() => set("max", f.max === "300" ? "900" : "300")}>Under $300 true cost</button>
        <button type="button" className={f.maxPt === "30" ? "chipBtn active" : "chipBtn"} aria-pressed={f.maxPt === "30"} onClick={() => set("maxPt", f.maxPt === "30" ? "120" : "30")}>PT under 30 min</button>
        <span className="chipBarCount">{showingLabel(shown.length, results.length)}</span>
      </div>
      {filtersOpen && <button type="button" className="drawerScrim" aria-label="Close filters" onClick={() => setFiltersOpen(false)} />}
      <aside className={filtersOpen ? "filterRail drawer open" : "filterRail drawer"} aria-hidden={!filtersOpen}>
        <div className="railHead"><button type="button" className="filtersToggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>Filters{chips.length ? ` (${chips.length} on)` : ""}</button>
          {chips.length > 0 && <button type="button" className="linkBtn" onClick={() => setF(DEFAULTS)}>Clear all ({chips.length})</button>}
        </div>
        <form className="railForm open" onSubmit={e => e.preventDefault()}>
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
      <div className={`splitLayout view-${mobileView}`}>
      <div className="resultsMain">
        <div className="resultsHead">
          <p className="resultsCount">{showingLabel(shown.length, results.length)}</p>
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
          {(adsEnabled && !publicDemo ? insertAdSlots(shown, shown.slice(0,1)) : shown.map(item=>({kind:"organic" as const,item}))).map((slot,i) =>
            slot.kind === "ad" ? (
              <ListingCard key={`ad-${slot.slot}-${i}`} listing={slot.item} sample={priceSample} campusSlug={campus} anchorSlug={anchorSlug} promoted moveIn={f.moveIn||undefined} moveOut={f.moveOut||undefined} />) : (
              <ListingCard key={slot.item.id} listing={slot.item} sample={priceSample} campusSlug={campus} anchorSlug={anchorSlug}
                isNew={isNewSinceVisit(slot.item, lastVisit)}
                moveIn={f.moveIn || undefined} moveOut={f.moveOut || undefined} />))}
        </div>
        {shown.length < results.length && (
          <div className="showMoreWrap">
            <button type="button" className="primaryBtn showMoreBtn"
              onClick={() => setVisibleCount(nextVisibleCount(visibleCount, results.length))}>
              Show more ({Math.min(SEARCH_PAGE_SIZE, results.length - shown.length)} more)
            </button>
            <p className="muted small">{showingLabel(shown.length, results.length)} — map pins match the listings shown.</p>
          </div>)}
        {error && <p className="warn" role="alert">Could not load places. Check your connection and try again.</p>}
        {loaded && !error && results.length === 0 && (
          <div className="emptyState"><h2>No places match those filters.</h2>
            <p className="muted">Try a wider budget or PT time{publicDemo
              ? ", or browse Monash Clayton — expired research listings are hidden until rechecked."
              : ", post a room, or add a room-wanted post."}</p>
            <button type="button" className="primaryBtn" onClick={() => setF(DEFAULTS)}>Clear all filters</button>
          </div>)}
      </div>
      <aside className="mapPane" aria-label="Listings map">
        <SearchMap listings={shown} anchorName={anchor.name} onSelect={focusCard} />
      </aside>
      </div>
      <button type="button" className="mapToggle" aria-pressed={mobileView === "map"}
        onClick={() => setMobileView(mobileView === "map" ? "list" : "map")}>
        {mobileView === "map" ? "Show list" : "Show map"}</button>
    </section>
  );
}
export default function SearchPage() { return <Suspense><SearchInner /></Suspense>; }
