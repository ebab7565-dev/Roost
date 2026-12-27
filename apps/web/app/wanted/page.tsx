"use client";
import { useCallback, useEffect, useState } from "react";
import type { WantedPost } from "@nestegg/core";
type Row = WantedPost & { matchCount: number };
export default function WantedPage() {
  const [rows, setRows] = useState<Row[]>([]); const [note, setNote] = useState("");
  const [v, setV] = useState({ campusSlug:"monash-clayton", suburbs:"Clayton", maxTrueCost:300, moveInBy:"", leaseWeeks:26, type:"room", notes:"" });
  const load = useCallback(() => { fetch("/api/wanted?campus=monash-clayton").then(r=>r.json()).then(d=>setRows(d.wanted ?? [])); }, []);
  useEffect(load, [load]);
  const submit = async () => {
    const r = await fetch("/api/wanted", { method:"POST", headers:{ "content-type":"application/json" },
      body: JSON.stringify({ campusSlug:v.campusSlug, suburbs:v.suburbs.split(",").map(s=>s.trim()).filter(Boolean),
        maxTrueCost:v.maxTrueCost, moveInBy:v.moveInBy || undefined, leaseWeeks:v.leaseWeeks, types:[v.type], notes:v.notes }) });
    const d = await r.json();
    setNote(r.ok ? "Submitted — room-wanted posts are held for moderation, then published for 14 days. Contact stays relay-only; posts with email/phone are rejected."
      : `Not posted: ${(d.errors??[]).join(", ")}`);
    load();
  };
  const set = (k:string,val:unknown)=>setV(p=>({...p,[k]:val}));
  return (
    <section className="results">
      <h1>Room-wanted board</h1>
      <p className="muted">Looking for a place near Monash Clayton? Post what you need. Posts are held for moderation before publishing. No public contact details — email/phone in your notes is rejected, and posters reach you via relay.</p>
      <form className="formGrid" onSubmit={e=>e.preventDefault()}>
        <label>Suburbs (comma separated)<input value={v.suburbs} onChange={e=>set("suburbs",e.target.value)} /></label>
        <label>Max true cost/week $<input type="number" value={v.maxTrueCost} onChange={e=>set("maxTrueCost",Number(e.target.value))} /></label>
        <label>Move in by<input type="date" value={v.moveInBy} onChange={e=>set("moveInBy",e.target.value)} /></label>
        <label>Lease weeks<input type="number" value={v.leaseWeeks} onChange={e=>set("leaseWeeks",Number(e.target.value))} /></label>
        <label>Type<select value={v.type} onChange={e=>set("type",e.target.value)}>
          <option value="room">Room</option><option value="sublet">Sublet</option><option value="lease_transfer">Lease transfer</option>
          <option value="studio">Studio</option><option value="homestay">Homestay</option></select></label>
        <label>Notes (no email/phone)<textarea rows={3} value={v.notes} onChange={e=>set("notes",e.target.value)} /></label>
      </form>
      <button type="button" className="primaryBtn" onClick={submit}>Submit for moderation</button>
      {note && <p role="status">{note}</p>}
      <h2>Looking now ({rows.length})</h2>
      {rows.map(w => <article key={w.id} className="previewBox">
        <p><strong>Up to ${w.maxTrueCost}/week</strong> · {w.suburbs.join(", ") || "any suburb"} · {w.types.join(", ")}
          {w.moveInBy ? ` · by ${w.moveInBy}` : ""} · {w.matchCount} current match{w.matchCount===1?"":"es"} · expires {w.expiresAt.slice(0,10)}</p>
        {w.notes && <p>{w.notes}</p>}
        <button type="button" className="linkBtn" onClick={async () => {
          const r = await fetch("/api/report", { method:"POST", headers:{ "content-type":"application/json" },
            body: JSON.stringify({ id: w.id, targetType: "wanted", reason: "reported from wanted board" }) });
          setNote(r.ok ? "Thanks — reported for moderator review." : "Could not report right now.");
          load();
        }}>Report this post</button></article>)}
      {rows.length===0 && <p className="muted">No wanted posts yet.</p>}
    </section>
  );
}
