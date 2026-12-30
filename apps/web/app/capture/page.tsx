"use client";
import { useState } from "react";
import DemoNotice, { friendlyErrors } from "../DemoNotice";
/** Consented relay: paste your own text/link. Nothing is fetched or scraped. */
export default function CapturePage() {
  const [text, setText] = useState(""); const [preview, setPreview] = useState<unknown>(null);
  const [attested, setAttested] = useState(false); const [note, setNote] = useState(""); const [savedId, setSavedId] = useState("");
  const call = async (body: unknown) => {
    const r = await fetch("/api/capture", { method:"POST", headers:{ "content-type":"application/json" }, body: JSON.stringify(body) });
    return { r, d: await r.json() };
  };
  const doPreview = async () => { try { const { r, d } = await call({ action:"preview", text });
    if (!r.ok) { setPreview(null); setNote(`Preview not available: ${friendlyErrors(d.errors)}.`); return; }
    setNote(""); setPreview(d); } catch { setPreview(null); setNote("Preview not available: network error."); } };
  const save = async () => {
    const p = (preview as { preview?: Record<string, unknown> } | null)?.preview ?? {};
    const { r, d } = await call({ action:"save", attestedOwnText: attested, listing: {
      title: String(p.title ?? "Captured place"), suburb: String(p.suburb ?? "Clayton"), campusSlug:"monash-clayton",
      type: p.type ?? "room", rentPerWeek: Number(p.rentPerWeek ?? 250), billsIncluded: Boolean(p.billsIncluded),
      estimatedBillsPerWeek: 30, bond: p.bond ? Number(p.bond) : undefined, availableFrom:"2027-02-01", leaseWeeks:26,
      consentStatus:"unsure", sourceUrl: p.sourceUrl, description:"Private capture — confirm details before any public listing." } });
    if (r.ok) { setSavedId(d.listing.id); setNote("Saved as private_capture. It cannot publish until the rights holder confirms and moderation approves."); }
    else setNote(`Not saved: ${friendlyErrors(d.errors)}.`);
  };
  const confirm = async () => {
    const { r, d } = await call({ action:"confirm_rights", id: savedId, declared: attested });
    setNote(r.ok ? "Rights-holder confirmation recorded. Listing is now in the moderation queue — still not public." : `Not confirmed: ${friendlyErrors(d.errors)}.`);
  };
  return (
    <section className="results">
      <h1>Relay a listing you have rights to</h1>
      <DemoNotice action="Relay capture" />
      <p className="muted">Paste your own listing text or a link for your own comparison, or cross-post a place you have the
        right to list. Roost never scrapes Facebook, REA, Domain or Flatmates, and nothing is fetched from your link.
        Captures are private by default and can never auto-publish.</p>
      <label>Your text or link<textarea rows={7} value={text} onChange={e=>setText(e.target.value)}
        placeholder={"Room in Clayton $250/week bills included, furnished…"} /></label>
      <div className="cardActions"><button type="button" onClick={doPreview}>Preview parse</button></div>
      {preview !== null && <pre className="previewBox">{JSON.stringify(preview, null, 2)}</pre>}
      <label className="check"><input type="checkbox" checked={attested} onChange={e=>setAttested(e.target.checked)} />
        I attest this is my own text / I have the right to use it, and I understand private captures do not publish.</label>
      <div className="cardActions">
        <button type="button" className="primaryBtn" disabled={!attested || preview===null} onClick={save}>Save private capture</button>
        {savedId && <button type="button" onClick={confirm}>I am the rights holder — send to moderation</button>}
      </div>
      {note && <p role="status" className="previewBox">{note}</p>}
    </section>
  );
}
