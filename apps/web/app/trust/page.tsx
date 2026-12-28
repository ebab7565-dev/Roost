"use client";
import { useEffect, useState } from "react";
import { BOND_LEASE_CHECKLIST, scamCheck, type ScamCheckInput } from "@roost/core";

const FLAGS: { key: keyof ScamCheckInput; label: string }[] = [
  { key: "payBeforeInspection", label: "Asked to pay bond/rent before inspecting" },
  { key: "refusesInspection", label: "Inspection refused or endlessly delayed" },
  { key: "pressureToDecideNow", label: "Pressure to decide or pay immediately" },
  { key: "offPlatformPayment", label: "Gift cards, crypto or untraceable transfer requested" },
  { key: "consentUnsure", label: "Sublet/transfer consent unsure or not asked" },
  { key: "contactDetailsInText", label: "Contact details pushed into the listing text" },
];
export default function TrustPage() {
  const [flags, setFlags] = useState<ScamCheckInput>({});
  const [bondWeeks, setBondWeeks] = useState("");
  const [pricePct, setPricePct] = useState("");
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [report, setReport] = useState({ place: "", reason: "suspected scam" });
  const [note, setNote] = useState("");
  useEffect(() => { try {
    const saved = JSON.parse(localStorage.getItem("roost-bond-lease-checklist") ?? "{}") as Record<string, boolean>;
    requestAnimationFrame(() => setDone(saved));
  } catch { /* device only */ } }, []);
  const result = scamCheck({ ...flags,
    bondWeeks: bondWeeks ? Number(bondWeeks) : undefined,
    priceVsMedianPct: pricePct ? Number(pricePct) : undefined });
  const toggleDone = (key: string, value: boolean) => {
    const next = { ...done, [key]: value }; setDone(next);
    try { localStorage.setItem("roost-bond-lease-checklist", JSON.stringify(next)); } catch { /* device only */ }
  };
  const submitReport = async () => {
    const text = `Roost report: ${report.reason} — ${report.place || "(place not named)"}. ` +
      `Scam-check level at report time: ${result.level}.`;
    try {
      const key = "roost-reports";
      const prev: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      localStorage.setItem(key, JSON.stringify([...(Array.isArray(prev) ? prev : []),
        { at: new Date().toISOString(), text }]));
      await navigator.clipboard.writeText(text);
      setNote("Report saved in this browser and copied. The read-only demo cannot send reports yet, " +
        "so nothing was transmitted — paste it to the operator channel that shared this demo, " +
        "and report the original listing at its source too.");
    } catch { setNote("Could not save the report in this browser."); }
  };
  return (<section className="results">
    <h1 className="pageTitle">Trust &amp; safety</h1>
    <p className="muted">Roost never takes payments, bond or rent, and never calls a listing
      &quot;verified safe&quot;. This check is a warning aid based on classic scam shapes.</p>
    <h2>Scam check</h2>
    <form className="formGrid" onSubmit={e => e.preventDefault()}>
      {FLAGS.map(f => (
        <label key={f.key} className="check">
          <input type="checkbox" checked={Boolean(flags[f.key])}
            onChange={e => setFlags({ ...flags, [f.key]: e.target.checked })} /> {f.label}</label>))}
      <label>Bond (weeks of rent, if stated)<input type="number" step="0.5" value={bondWeeks}
        onChange={e => setBondWeeks(e.target.value)} placeholder="e.g. 4" /></label>
      <label>Price vs similar places (% , negative = cheaper)<input type="number" value={pricePct}
        onChange={e => setPricePct(e.target.value)} placeholder="e.g. -40" /></label>
    </form>
    <article className={result.level === "low" ? "previewBox" : "warn"} aria-live="polite">
      <h3>{result.level === "high" ? "High risk — stop and verify"
        : result.level === "caution" ? "Caution — verify before any payment"
        : "No classic scam flags ticked"}</h3>
      {result.reasons.length > 0
        ? <ul>{result.reasons.map(r => <li key={r}>{r}</li>)}</ul>
        : <p>Still inspect, verify identity and right to rent, and lodge bond properly.</p>}
      <ul>{result.actions.map(a => <li key={a}>{a}</li>)}</ul>
    </article>
    <h2>Bond &amp; lease checklist</h2>
    <p className="muted">Saved on this device only. Rules differ by state/territory — check yours.</p>
    {BOND_LEASE_CHECKLIST.map(item => (
      <label key={item.key} className="check checklistItem">
        <input type="checkbox" checked={Boolean(done[item.key])}
          onChange={e => toggleDone(item.key, e.target.checked)} />
        <span><strong>{item.label}</strong><br /><span className="muted">{item.detail}</span></span>
      </label>))}
    <h2>Report a place</h2>
    <p className="muted">In the full product, three reports demote a listing or wanted post back to
      human moderation. In this read-only demo the report stays in your browser (copied for the operator).</p>
    <form className="formGrid" onSubmit={e => e.preventDefault()}>
      <label>Place (suburb + source)<input value={report.place}
        onChange={e => setReport({ ...report, place: e.target.value })}
        placeholder="e.g. Clayton room, Flatmates, checked 28 Dec" /></label>
      <label>Reason<select value={report.reason}
        onChange={e => setReport({ ...report, reason: e.target.value })}>
        <option>suspected scam</option><option>place appears gone</option>
        <option>price appears wrong</option><option>photos/copy not theirs</option>
        <option>takedown or correction</option></select></label>
    </form>
    <button type="button" className="primaryBtn" onClick={submitReport}>Save + copy report</button>
    {note && <p role="status">{note}</p>}
  </section>);
}
