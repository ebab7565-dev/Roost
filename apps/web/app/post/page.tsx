"use client";
import { useEffect, useState } from "react";
import { TYPE_LABELS, trueWeeklyCost, validateListing, type ListingType } from "@roost/core";
import DemoNotice, { friendlyErrors } from "../DemoNotice";

export default function PostPage() {
  const [v, setV] = useState({ title:"", suburb:"Clayton", campusSlug:"monash-clayton", type:"room" as ListingType,
    rentPerWeek:250, billsIncluded:false, estimatedBillsPerWeek:30, bond:1000, availableFrom:"", leaseWeeks:26,
    bedrooms:4, bathrooms:2, householdCount:"", ageRange:"", genderSplit:"", furnished:false, ensuite:false,
    consentStatus:"not_required", description:"", rightToListDeclared:false, posterContact:"" });
  const [photos, setPhotos] = useState<{ name: string; hash: string }[]>([]);
  const [photoAttested, setPhotoAttested] = useState(false);
  const pickPhotos = async (files: FileList | null) => {
    const picked = [...(files ?? [])].filter(f => f.type.startsWith("image/") && f.size <= 8_000_000).slice(0, 20);
    const hashed = await Promise.all(picked.map(async f => {
      const digest = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
      return { name: f.name, hash: [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("") };
    }));
    setPhotos(hashed);
  };
  const [preview, setPreview] = useState(false); const [result, setResult] = useState("");
  const [attempted, setAttempted] = useState(false); const [submitting, setSubmitting] = useState(false);
  const [demand, setDemand] = useState<{ count: number; medianBudget: number | null; label: string } | null>(null);
  const set = (k: string, val: unknown) => setV(p => ({ ...p, [k]: val }));
  const listing = { ...v, householdCount: v.householdCount === "" ? undefined : Number(v.householdCount),
    ageRange: v.ageRange || undefined, genderSplit: (v.genderSplit || undefined) as never,
    rightsStatus: "rights_holder_supplied" as const, lastConfirmedAt: new Date().toISOString(),
    photoNames: photos.map(p => p.name),
    photos: photos.map((p, i) => ({ storageKey: `pending-upload/${p.hash}/${p.name}`,
      alt: `Photo ${i + 1} of the ${v.type.replaceAll("_", " ")} in ${v.suburb}, supplied by the poster`,
      rightsBasis: "direct_poster_upload" as const, attested: photoAttested,
      moderationStatus: "pending" as const, photoHash: p.hash, sortOrder: i, isCover: i === 0 })) };
  const errors = validateListing(listing as never);
  // Wanted-match preview: aggregate demand only, refreshed as the form changes.
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      const p = new URLSearchParams({ preview: "1", campus: v.campusSlug, type: v.type,
        trueCost: String(trueWeeklyCost(listing)), leaseWeeks: String(v.leaseWeeks) });
      if (v.availableFrom) p.set("availableFrom", v.availableFrom);
      fetch(`/api/wanted?${p}`, { signal: ctrl.signal }).then(r => r.json())
        .then(d => setDemand(d.demand ?? null)).catch(() => { /* preview is optional */ });
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.campusSlug, v.type, v.rentPerWeek, v.billsIncluded, v.estimatedBillsPerWeek, v.availableFrom, v.leaseWeeks]);
  const submit = async () => {
    setAttempted(true);
    if (submitting) return;
    if (!v.posterContact.includes("@")) { setResult("Not submitted: enter a valid contact email (relay-only, never public)."); return; }
    if (errors.length > 0) { setResult(`Not submitted: ${friendlyErrors(errors)}.`); return; }
    setSubmitting(true);
    try {
    const r = await fetch("/api/listings", { method:"POST", headers:{ "content-type":"application/json" },
      body: JSON.stringify({ listing, posterContact: v.posterContact }) });
    const d = await r.json();
    setResult(r.ok ? `Submitted to moderation. Listing id ${d.listing.id}. Keep your reconfirm token private: ${d.reconfirmToken} (dev only — production emails it). Rooms/sublets expire in 7 days, others 14, unless reconfirmed.`
      : `Not submitted: ${friendlyErrors(d.errors)}.`);
    } catch { setResult("Not submitted: network error, please try again."); }
    finally { setSubmitting(false); }
  };
  return (
    <section className="results postPage">
      <h1>Post a listing</h1>
      <DemoNotice action="Posting" />
      <p className="muted">Free. Optional promotion is built but not launched; no payment is taken now. Contact is relay-only — no public email or phone.
        Every listing and photo is held for moderation first. Dev: photo hashes and rights records are stored, image bytes await approved storage.</p>
      <form className="formGrid postCard" onSubmit={e => e.preventDefault()}>
        <label>Title<input value={v.title} onChange={e=>set("title",e.target.value)} placeholder="Sunny room near Clayton station" /></label>
        <label>Type<select value={v.type} onChange={e=>set("type",e.target.value)}>
          {Object.entries(TYPE_LABELS).map(([k,label]) => <option key={k} value={k}>{label}</option>)}</select></label>
        <label>Campus<select value={v.campusSlug} onChange={e=>set("campusSlug",e.target.value)}>
          <option value="monash-clayton">Monash Clayton</option><option value="monash-caulfield">Monash Caulfield</option>
          <option value="unimelb-parkville">UniMelb Parkville</option><option value="rmit-city">RMIT City</option><option value="deakin-burwood">Deakin Burwood</option><option value="latrobe-bundoora">La Trobe Bundoora</option><option value="swinburne-hawthorn">Swinburne Hawthorn</option></select></label>
        <label>Suburb (no exact address)<input value={v.suburb} onChange={e=>set("suburb",e.target.value)} /></label>
        <label>Rent $/week<input type="number" value={v.rentPerWeek} onChange={e=>set("rentPerWeek",Number(e.target.value))} /></label>
        <label className="check"><input type="checkbox" checked={v.billsIncluded} onChange={e=>set("billsIncluded",e.target.checked)} /> Bills included</label>
        {!v.billsIncluded && <label>Estimated bills $/week<input type="number" value={v.estimatedBillsPerWeek} onChange={e=>set("estimatedBillsPerWeek",Number(e.target.value))} /></label>}
        <label>Bond $<input type="number" value={v.bond} onChange={e=>set("bond",Number(e.target.value))} /></label>
        <label>Available from<input type="date" value={v.availableFrom} onChange={e=>set("availableFrom",e.target.value)} /></label>
        <label>Lease length (weeks)<input type="number" value={v.leaseWeeks} onChange={e=>set("leaseWeeks",Number(e.target.value))} /></label>
        <label>Bedrooms<input type="number" value={v.bedrooms} onChange={e=>set("bedrooms",Number(e.target.value))} /></label>
        <label>Bathrooms<input type="number" value={v.bathrooms} onChange={e=>set("bathrooms",Number(e.target.value))} /></label>
        <label>People living there (optional)<input type="number" value={v.householdCount} onChange={e=>set("householdCount",e.target.value)} /></label>
        <label>Age range (optional, e.g. 19–23)<input value={v.ageRange} onChange={e=>set("ageRange",e.target.value)} /></label>
        <label>Household (optional)<select value={v.genderSplit} onChange={e=>set("genderSplit",e.target.value)}>
          <option value="">Not listed</option><option value="M+F">M+F</option><option value="F">F</option><option value="M">M</option></select></label>
        <label className="check"><input type="checkbox" checked={v.furnished} onChange={e=>set("furnished",e.target.checked)} /> Furnished</label>
        <label className="check"><input type="checkbox" checked={v.ensuite} onChange={e=>set("ensuite",e.target.checked)} /> Ensuite</label>
        <label>Sublet/transfer consent<select value={v.consentStatus} onChange={e=>set("consentStatus",e.target.value)}>
          <option value="not_required">Not required</option><option value="granted">Granted</option>
          <option value="requested">Requested</option><option value="not_asked">Not asked yet</option><option value="unsure">Unsure</option></select></label>
        <label>Your photos (first is the cover; held for photo moderation)
          <input type="file" accept="image/*" multiple onChange={e => void pickPhotos(e.target.files)} />
          <span className="muted">{photos.length
            ? photos.map((p, i) => `${i === 0 ? "Cover: " : ""}${p.name}`).join(", ")
            : "No photos yet — card shows labelled suburb photography instead."}</span></label>
        <label className="check"><input type="checkbox" checked={photoAttested}
          onChange={e=>setPhotoAttested(e.target.checked)} />
          I took these photos or hold the right to supply them to Roost.</label>
        <label>Description (no email/phone — relay only)<textarea rows={4} value={v.description} onChange={e=>set("description",e.target.value)} /></label>
        <label>Your email for relay + reconfirm (never public)<input type="email" value={v.posterContact} onChange={e=>set("posterContact",e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={v.rightToListDeclared} onChange={e=>set("rightToListDeclared",e.target.checked)} />
          I declare I have the right to list this place and the details are accurate.</label>
      <div className="promotionBox">
        <h4>Promote this listing (coming soon)</h4>
        <p>After moderation, you will be able to promote for <strong>$9.99 per week</strong>.
          No auto-renew. Paid placement is labelled, matched to search filters, and never buys a trust badge.
          Payments are switched off until launch, so nothing is charged today.</p>
        <label>Promotion weeks<select defaultValue="1"><option value="1">1 week · $9.99</option>
          <option value="2">2 weeks · $19.98</option><option value="4">4 weeks · $39.96</option></select></label>
        <button type="button" disabled>Promotion not launched yet</button>
      </div>
      <div className="featureBox demandBox" aria-live="polite">
        <h4>Demand for a place like this</h4>
        <p>{demand ? demand.label : "Checking published room-wanted posts…"}</p>
        {demand?.medianBudget != null && (
          <p className="muted small">Median budget of matching seekers: ${demand.medianBudget}/week true cost.</p>)}
      </div>
      {attempted && errors.length > 0 && <p className="warn">Please fix: {errors.map(e => e.replaceAll("_", " ")).join(", ")}.</p>}
      <div className="postActions">
        <button type="button" onClick={() => setPreview(!preview)}>Preview</button>
        <button type="submit" className="primaryBtn submitBtn" disabled={submitting} onClick={submit}>{submitting ? "Submitting…" : "Submit to moderation"}</button>
      </div>
      </form>
      {preview && <div className="previewBox"><h3>{v.title || "Untitled"}</h3>
        <p className="price">${trueWeeklyCost(listing)}/week <span>true cost</span></p>
        <p>{TYPE_LABELS[v.type]} · {v.suburb} · from {v.availableFrom || "—"} · {v.leaseWeeks} weeks · bond ${v.bond}</p>
        <p>{v.description}</p></div>}
      {result && <p role="status" className="previewBox">{result}</p>}
    </section>
  );
}
