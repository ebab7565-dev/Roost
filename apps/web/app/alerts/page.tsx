"use client";
import { useEffect, useState } from "react";
import { alertMatches, validateAlert, type AlertCriteria } from "@roost/core";
import type { HeatPin } from "../../lib/heatmap";

interface SavedAlert extends AlertCriteria { id: string; label: string; createdAt: string }
const KEY = "roost-alerts";
function read(): SavedAlert[] {
  try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v as SavedAlert[] : []; } catch { return []; }
}
/** Alerts are local-first: criteria + matches on this device. Email alerts
 *  need hosted accounts/email (not approved yet), so nothing is sent. */
export default function AlertsPage() {
  const [alerts, setAlerts] = useState<SavedAlert[]>([]);
  const [pins, setPins] = useState<HeatPin[]>([]);
  const [v, setV] = useState({ city: "Melbourne", suburb: "", type: "any", maxTrueCost: 350 });
  const [note, setNote] = useState("");
  useEffect(() => { requestAnimationFrame(() => setAlerts(read()));
    fetch("/api/heatmap").then(r => r.json()).then(d => setPins(d.pins ?? [])).catch(() => {}); }, []);
  const save = (next: SavedAlert[]) => { setAlerts(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* device only */ } };
  const add = () => {
    const criteria: AlertCriteria = { city: v.city, suburb: v.suburb || undefined,
      type: v.type as AlertCriteria["type"], maxTrueCost: v.maxTrueCost };
    const errors = validateAlert(criteria);
    if (errors.length) { setNote(`Not saved: ${errors.join(", ")}`); return; }
    save([...alerts, { ...criteria, id: `alert-${Date.now()}`,
      label: `${v.suburb || v.city} · ${v.type === "any" ? "any type" : v.type} · up to $${v.maxTrueCost}/week`,
      createdAt: new Date().toISOString() }]);
    setNote("Alert saved on this device. Roost checks it against the current research snapshot here; email alerts start only once hosted accounts exist.");
  };
  const matchesFor = (a: SavedAlert) => pins.filter(p => alertMatches(
    { city: p.city, suburb: p.suburb, type: p.type as never, rentPerWeek: p.rentPerWeek,
      billsIncluded: false, estimatedBillsPerWeek: 0 }, a));
  return (<section className="results">
    <h1 className="pageTitle">Alerts</h1>
    <p className="muted">Save a search and see matching research listings instantly.
      Alerts live on this device until hosted accounts and email are approved — no email is sent,
      and the read-only demo stores nothing on a server.</p>
    <form className="formGrid" onSubmit={e => e.preventDefault()}>
      <label>City<select value={v.city} onChange={e => setV({ ...v, city: e.target.value })}>
        {["Melbourne","Sydney","Brisbane","Perth","Adelaide"].map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Suburb (optional)<input value={v.suburb} placeholder="e.g. Clayton"
        onChange={e => setV({ ...v, suburb: e.target.value })} /></label>
      <label>Type<select value={v.type} onChange={e => setV({ ...v, type: e.target.value })}>
        <option value="any">Any type</option><option value="room">Room</option>
        <option value="sublet">Sublet</option><option value="lease_transfer">Lease transfer</option>
        <option value="studio">Studio</option><option value="homestay">Spare room / homestay</option></select></label>
      <label>Max rent/week $<input type="number" value={v.maxTrueCost}
        onChange={e => setV({ ...v, maxTrueCost: Number(e.target.value) })} /></label>
    </form>
    <button type="button" className="primaryBtn" onClick={add}>Save alert on this device</button>
    {note && <p role="status">{note}</p>}
    <h2>Your alerts ({alerts.length})</h2>
    {alerts.length === 0 && <p className="muted">No alerts yet.</p>}
    {alerts.map(a => { const m = matchesFor(a); return (
      <article key={a.id} className="previewBox">
        <h3>{a.label}</h3>
        <p className="muted">{m.length} matching research listing{m.length === 1 ? "" : "s"} in the
          current snapshot (checked dates on each source). Rent only — bills vary, check the source.</p>
        <ul className="heatPinList">{m.slice(0, 8).map(p => (
          <li key={p.id}><a className="sourceLink" href={p.sourceUrl} target="_blank" rel="noopener noreferrer">
            ${p.rentPerWeek}/week — {p.title}</a> <span className="muted small">
            {p.suburb}, {p.city} · checked {p.checkedDate} · {p.sourceName}</span></li>))}</ul>
        <button type="button" className="compareBtn"
          onClick={() => save(alerts.filter(x => x.id !== a.id))}>Delete alert</button>
      </article>); })}
  </section>);
}
