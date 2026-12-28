"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { HeatPin, SuburbStat, CityStat } from "../../lib/heatmap";
import HeatMap from "./HeatMap";

interface Data { pins: HeatPin[]; suburbs: SuburbStat[]; cities: CityStat[];
  checkedDates: string[]; exactPins: number; suburbPins: number;
  listedAddressPins: number; catalogueTotal?: number; excludedExpired?: number; snapshotNote: string }
const CITIES = ["Melbourne", "Sydney", "Brisbane", "Perth", "Adelaide"];
// Cream -> orange -> maroon, discrete bins (no gradient slop, legend in $).
const BIN_COLOURS = ["#f3d9ae", "#eda25c", "#e86a17", "#b03a2e", "#7c1d22"];
function bins(rents: number[]): number[] {
  const v = [...rents].sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map(q => v[Math.min(v.length - 1, Math.floor(q * v.length))] ?? 0);
}

export default function HeatmapPage() {
  const [data, setData] = useState<Data | null>(null);
  const [city, setCity] = useState("Melbourne");
  const [date, setDate] = useState("all");
  const [selected, setSelected] = useState<HeatPin | null>(null);
  const [suburb, setSuburb] = useState<string>("");
  const [focus, setFocus] = useState<{ lat: number; lng: number; zoom: number; key: string } | null>(null);
  const focusSeq = useRef(0);
  const focusPins = (rows: HeatPin[], zoom: number) => {
    if (!rows.length) return;
    setFocus({ lat: rows.reduce((a, r) => a + r.lat, 0) / rows.length,
      lng: rows.reduce((a, r) => a + r.lng, 0) / rows.length, zoom,
      key: `${rows[0]!.id}:${rows.length}:${++focusSeq.current}` });
  };
  useEffect(() => { fetch("/api/heatmap").then(r => r.json()).then(setData).catch(() => setData(null)); }, []);
  const pins = useMemo(() => (data?.pins ?? []).filter(p =>
    p.city === city && (date === "all" || p.checkedDate === date)), [data, city, date]);
  const edges = useMemo(() => bins(pins.map(p => p.rentPerWeek)), [pins]);
  const suburbs = useMemo(() => {
    // Recompute suburb medians for the active city/date from pins shown.
    const by = new Map<string, HeatPin[]>();
    for (const p of pins) by.set(p.suburb, [...(by.get(p.suburb) ?? []), p]);
    const all = new Map((data?.suburbs ?? []).filter(s => s.city === city).map(s => [s.suburb, s]));
    return [...by.entries()].map(([name, rows]) => {
      const rents = rows.map(r => r.rentPerWeek).sort((a, b) => a - b);
      const m = Math.floor(rents.length / 2);
      return { suburb: name, n: rows.length,
        median: rents.length % 2 ? rents[m]! : (rents[m - 1]! + rents[m]!) / 2,
        min: rents[0]!, max: rents[rents.length - 1]!,
        change: date === "all" ? all.get(name)?.change ?? null : null };
    }).sort((a, b) => b.n - a.n);
  }, [pins, data, city, date]);
  if (!data) return <section className="results"><h1 className="pageTitle">Price heatmap</h1>
    <p className="muted">Loading the research snapshot…</p></section>;
  const cityStat = data.cities.find(c => c.city === city);
  const suburbPins = suburb ? pins.filter(p => p.suburb === suburb) : [];
  return (
    <section className="results heatmapPage">
      <div className="resultsHead"><div>
        <h1 className="pageTitle">Price heatmap</h1>
        <p className="muted">Research listings snapshot, checked {data.checkedDates.join(" and ")}.
          Every unexpired listing is pinned ({data.pins.length} of {data.catalogueTotal ?? data.pins.length};
          {data.excludedExpired ?? 0} expired checks hidden): {data.exactPins} exact-address pins (geocoded, as publicly listed)
          and {data.suburbPins} approximate suburb pins spread around the suburb centre for readability —
          not addresses. {data.listedAddressPins} listings show a publicly listed address/street.</p>
        <p className="muted small">{data.snapshotNote} Suburb change is shown only where the same suburb
          was checked on two dates with at least 5 listings each; it compares different listings,
          so read it as a sample shift, not a price index.</p>
      </div></div>
      <div className="heatControls" role="group" aria-label="City">
        {CITIES.map(c => <button key={c} type="button" className={city === c ? "stayBtn active" : "stayBtn"}
          onClick={() => { setCity(c); setSelected(null); setSuburb(""); }}>{c}</button>)}
      </div>
      <div className="heatControls" role="group" aria-label="Checked date">
        <button type="button" className={date === "all" ? "stayBtn active" : "stayBtn"}
          onClick={() => setDate("all")}>All checked dates</button>
        {data.checkedDates.map(d => <button key={d} type="button"
          className={date === d ? "stayBtn active" : "stayBtn"} onClick={() => setDate(d)}>
          Checked {d}</button>)}
      </div>
      {cityStat && <p className="resultsCount">{city}: {pins.length} pins shown
        ({cityStat.exactPins} exact-address, {cityStat.suburbPins} approximate suburb) ·
        median ${cityStat.median}/week · range ${cityStat.min}–${cityStat.max} ·
        {cityStat.suburbs} suburbs</p>}
      <div className="heatLegend" aria-label="Rent per week colour legend">
        {BIN_COLOURS.map((c, i) => <span key={c}><i style={{ background: c }} />
          {i === 0 ? `≤ $${edges[0]}` : i === 4 ? `> $${edges[3]}` : `$${edges[i - 1]! + 1}–$${edges[i]}`}</span>)}
        <span className="muted">rent/week, {city} quintiles · ringed pin = exact listed address</span>
      </div>
      <HeatMap pins={pins} edges={edges} binColours={BIN_COLOURS}
        fitKey={`${city}:${date}`} focus={focus} selectedId={selected?.id ?? null}
        onSelect={p => { setSelected(p); setSuburb(p.suburb); }} />
      <p className="muted small">Interactive map — drag to pan, scroll or pinch to zoom.
        Ringed pins sit at a listed exact address; other pins are spread around the suburb
        centre and are not addresses. Click a pin for its summary and source.
        Map data © OpenStreetMap contributors.</p>
      {selected && (
        <article className="previewBox" aria-live="polite">
          <h2>{selected.title}</h2>
          <p><strong>${selected.rentPerWeek}/week</strong> · {selected.type.replaceAll("_", " ")} ·{" "}
            {selected.pinKind === "exact"
              ? <>Exact address as listed: {selected.listedAddress}</>
              : selected.listedAddress
                ? <>Listed as {selected.listedAddress}; pin is approximate (suburb centre)</>
                : <>Pin is the approximate centre of {selected.suburb}, not an exact address</>}
            {" "}· {selected.suburb}, {selected.city}</p>
          <p className="muted">Research listing · {selected.sourceName} · checked {selected.checkedDate}.
            Price and availability may have changed — verify at the source.</p>
          <p><a className="primaryBtn" href={selected.sourceUrl} target="_blank" rel="noopener noreferrer">
            Source ↗</a>{" "}
            <a className="headLink" href={`/search?q=${encodeURIComponent(selected.suburb)}`}>
              More in {selected.suburb}</a></p>
        </article>)}
      <h2>{city} suburbs — median, range, sample size</h2>
      <div className="tableWrap"><table className="compareTable">
        <thead><tr><th>Suburb</th><th>n</th><th>Median rent/week</th><th>Range</th>
          <th>Sample-median change (checked dates only)</th></tr></thead>
        <tbody>{suburbs.map(s => (
          <tr key={s.suburb}>
            <td><button type="button" className="linkBtn" onClick={() => { setSuburb(s.suburb); focusPins(pins.filter(p => p.suburb === s.suburb), 13); }}>{s.suburb}</button></td>
            <td>{s.n}</td><td>${s.median}</td><td>${s.min}–${s.max}</td>
            <td>{s.change
              ? `${s.change.fromDate} $${s.change.fromMedian} (n=${s.change.fromN}) → ` +
                `${s.change.toDate} $${s.change.toMedian} (n=${s.change.toN}): ` +
                `${s.change.delta >= 0 ? "+" : ""}$${s.change.delta} sample shift, different listings`
              : "Not comparable — needs ≥5 checked on each of two dates"}</td>
          </tr>))}</tbody></table></div>
      {suburb && <div><h2>{suburb} pins ({suburbPins.length})</h2>
        <ul className="heatPinList">{suburbPins.map(p => (
          <li key={p.id}><button type="button" className="linkBtn" onClick={() => { setSelected(p); focusPins([p], 15); }}>
            ${p.rentPerWeek}/week — {p.title}</button>{" "}
            <span className="muted small">{p.pinKind === "exact" ? "exact pin" : "approximate suburb pin"}
              {" "}· checked {p.checkedDate} · {p.sourceName}</span></li>))}</ul></div>}
    </section>
  );
}
