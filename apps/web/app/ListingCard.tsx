"use client";
import { useState, useSyncExternalStore } from "react";
import { STAY_WEEK_OPTIONS, TYPE_LABELS, accuracyLabel, arrangementLabel, dateFit, enquiryText, freshnessState, missingFields, orderedPhotos, pinPrecision, priceContext, priceOutlierCaution, stayCost, toggleId, trueWeeklyCost, trustTier,
  COMPARE_CAP, type ListingRecord, type PriceSampleItem } from "@roost/core";
import Image from "next/image";
import { galleryFor, photoFor } from "./ListingPhoto";
import { ANCHOR_CENTRES, osmEmbedUrl, osmLinkUrl, suburbCentre } from "./geo";
import { anchorBySlug } from "./anchors";

// localStorage-backed id lists (shortlist/compare), shared across every card
// and page via useSyncExternalStore + a same-tab change event. Per-device
// only until accounts exist.
const EMPTY_IDS: string[] = [];
const storedCache = new Map<string, { raw: string; ids: string[] }>();
function readStoredIds(key: string): string[] {
  const raw = localStorage.getItem(key) ?? "[]";
  const cached = storedCache.get(key);
  if (cached && cached.raw === raw) return cached.ids;
  let ids: string[] = [];
  try { const parsed: unknown = JSON.parse(raw); if (Array.isArray(parsed)) ids = parsed.filter(x => typeof x === "string"); }
  catch { /* corrupted storage reads as empty */ }
  storedCache.set(key, { raw, ids });
  return ids;
}
export function useStoredIds(key: string) {
  const ids = useSyncExternalStore(
    onChange => {
      const handler = () => onChange();
      window.addEventListener("roost-stored-ids", handler);
      window.addEventListener("storage", handler);
      return () => {
        window.removeEventListener("roost-stored-ids", handler);
        window.removeEventListener("storage", handler);
      };
    },
    () => readStoredIds(key),
    () => EMPTY_IDS,
  );
  const toggle = (id: string, cap = Infinity) => {
    const next = toggleId(readStoredIds(key), id, cap);
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event("roost-stored-ids"));
  };
  const setIds = (next: string[]) => {
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event("roost-stored-ids"));
  };
  const clear = () => {
    localStorage.setItem(key, "[]");
    window.dispatchEvent(new Event("roost-stored-ids"));
  };
  return { ids, toggle, clear, setIds };
}

const Heart = ({ filled }: { filled: boolean }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}
    stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M12 20.5C6 16.5 3 13.3 3 9.6 3 6.8 5.1 4.5 7.8 4.5c1.7 0 3.3.9 4.2 2.3.9-1.4 2.5-2.3 4.2-2.3 2.7 0 4.8 2.3 4.8 5.1 0 3.7-3 6.9-9 10.9Z"/></svg>
);
const Person = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>
);
const Clock = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
);
const Chevron = ({ open }: { open: boolean }) => (
  <svg className={open ? "chev open" : "chev"} width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
);

const SpecIcon = ({ kind }: { kind: "pt" | "uni" | "pin" | "bed" | "date" }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    {kind === "pt" && <><rect x="5" y="3" width="14" height="14" rx="2"/><path d="M5 11h14M8 21l2-4M16 21l-2-4"/><circle cx="9" cy="14" r=".5" fill="currentColor"/><circle cx="15" cy="14" r=".5" fill="currentColor"/></>}
    {kind === "uni" && <><path d="m12 4 10 5-10 5L2 9l10-5Z"/><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 9v5"/></>}
    {kind === "pin" && <><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></>}
    {kind === "bed" && <><path d="M3 18v-8M3 14h18v4M3 16h18M6 14v-2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></>}
    {kind === "date" && <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></>}
  </svg>);
export function cleanTitle(listing: ListingRecord) {
  const esc = listing.suburb.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return listing.title.replace(new RegExp(`^${esc}\\s*[—-]\\s*`, "i"), "");
}
export function subtitleFor(listing: ListingRecord) {
  const household = listing.householdCount ? `${listing.householdCount} housemates` : "Household not stated";
  const furnishing = listing.furnished === undefined ? "Furnishing not stated"
    : listing.furnished ? "Furnished" : "Unfurnished";
  return `${household} · ${furnishing}${listing.ensuite ? " · Ensuite" : ""}`;
}

export interface ListingCardProps {
  listing: ListingRecord;
  /** Unfiltered same-campus sample, for price-context percentile. */
  sample?: PriceSampleItem[]; campusSlug?: string; anchorSlug?: string;
  moveIn?: string; moveOut?: string;
  /** Checked since this visitor last viewed the anchor (local tracking). */
  isNew?: boolean; promoted?: boolean;
}
export default function ListingCard({ listing, sample, campusSlug, anchorSlug, moveIn, moveOut, isNew, promoted }: ListingCardProps) {
  const [open, setOpen] = useState(false);
  const [sourceNote, setSourceNote] = useState(""); const [compareNote, setCompareNote] = useState("");
  const [msg, setMsg] = useState(""); const [reply, setReply] = useState(""); const [note, setNote] = useState("");
  const [stayWeeks, setStayWeeks] = useState<number>(26);
  const [copied, setCopied] = useState(""); const [photoIdx, setPhotoIdx] = useState(0);
  const [mapOpen, setMapOpen] = useState(false); const [touchX, setTouchX] = useState<number | null>(null);
  const missing = missingFields(listing);
  const cost = stayCost(listing, stayWeeks);
  const campus = campusSlug ?? listing.campusSlug ?? "monash-clayton";
  const anchor = anchorBySlug(anchorSlug ?? campus);
  const nearestPtLabel = listing.nearestPtDistanceKm === undefined ? "—"
    : `~${listing.nearestPtDistanceKm.toFixed(1)} km`;
  const context = sample ? priceContext(listing, sample, campus) : null;
  const caution = sample ? priceOutlierCaution(listing, sample, campus) : null;
  const trust = trustTier(listing);
  const fresh = freshnessState(listing);
  const [reportNote, setReportNote] = useState("");
  const report = (kind: "gone" | "wrong_price") => {
    // Read-only demo: the report is stored only in this browser and offered
    // as copyable text. Roost does not pretend it was sent anywhere.
    const text = `Roost report: ${kind === "gone" ? "place appears gone" : "price appears wrong"} — ` +
      `${listing.title}, ${listing.suburb}${listing.city ? `, ${listing.city}` : ""}` +
      `${listing.sourceUrl ? ` (${listing.sourceUrl})` : ""}, checked ${fresh.checkedDate ?? "unknown"}.`;
    try {
      const key = "roost-reports";
      const prev = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown[];
      localStorage.setItem(key, JSON.stringify([...prev,
        { id: listing.id, kind, at: new Date().toISOString(), text }]));
    } catch { /* storage unavailable; copyable text below still works */ }
    navigator.clipboard?.writeText(text).catch(() => {});
    setReportNote("Saved in this browser and copied — the read-only demo cannot send reports, " +
      "so nothing was transmitted. Email it to roost.rooms@gmail.com for correction or takedown.");
  };
  const fit = moveIn ? dateFit(listing, moveIn, moveOut || undefined) : null;
  const money = (n: number) => `$${Math.round(n).toLocaleString("en-AU")}`;
  const range = (lo: number, hi: number) => lo === hi ? money(lo) : `${money(lo)}–${money(hi)}`;
  const copyEnquiry = async () => {
    try { await navigator.clipboard.writeText(enquiryText(listing)); setCopied("Enquiry copied — paste it into the source listing."); }
    catch { setCopied("Copy failed — select the text below and copy it manually."); }
  };
  // "Available now" at source was recorded as the check date; say so
  // instead of implying a stated exact date. Minimum stay is shown as
  // stated — most observations have no fixed leaseWeeks figure.
  const availableLabel = !listing.availableFrom ? "Not stated"
    : listing.sourceCheckedAt && listing.availableFrom === listing.sourceCheckedAt.slice(0, 10)
      ? "Now (at check)" : listing.availableFrom;
  const stayLabel = listing.leaseWeeks ? `${listing.leaseWeeks} wks`
    : listing.minStay ?? "stay not stated";
  const bedLabel = listing.bedrooms === 0 ? "Studio"
    : `${listing.bedrooms ?? "—"} bed`;
  const short = useStoredIds("roost-shortlist"); const compare = useStoredIds("roost-compare");
  const trueCost = trueWeeklyCost(listing);
  const seed = `${listing.id}|${listing.sourceUrl ?? listing.title}`;
  const post = async (path: string, body: unknown) => {
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setNote(r.ok ? (d.note ?? "Sent via Roost relay (dev: stored locally, no email sent).") : `Could not send: ${(d.errors ?? []).join(", ")}`);
  };
  const sourceDomain = listing.sourceUrl
    ? (() => { try { return new URL(listing.sourceUrl).hostname.replace(/^www\./, ""); } catch { return listing.sourceUrl; } })()
    : "";
  const sourceLink = listing.sourceUrl ? (
    <a className="sourceLink" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer">
      {listing.sourceName ?? sourceDomain} ↗</a>) : null;
  return (
    <article className={`${open ? "card lifted" : "card"}${promoted ? " adCard" : ""}`}
      onClick={e => {
        if ((e.target as HTMLElement).closest("button,a,input,textarea,select,label,details")) return;
        if (window.getSelection()?.toString()) return;
        setOpen(!open);
      }}
      onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      {(() => { const approved = orderedPhotos(listing.photos ?? [], { featureEnabled: listing.photoDisplayEnabled === true, listingEnabled: true, operatorEnabled: true });
        const frames = approved.length
          ? approved.map(p => ({ src: p.storageKey, alt: p.alt, position: "50% 50%", credit: p.credit, filePage: undefined as string | undefined }))
          : galleryFor(listing.suburb, seed, listing.city).map(p => ({ src: p.src, position: p.position,
              credit: p.credit as string | undefined, filePage: p.filePage as string | undefined,
              alt: `${p.alt} (licensed ${listing.city && listing.city !== "Melbourne" ? `${listing.city} city` : "neighbourhood"} photo, illustrative, not this property)` }));
        const frame = frames[photoIdx % frames.length]!;
        const step = (d: number) => setPhotoIdx(i => (i + d + frames.length) % frames.length);
        return (
        <div className="photo galleryMain" tabIndex={0} role="group"
          aria-label={approved.length ? "Listing photo gallery" : "Neighbourhood photo gallery, illustrative, not the property"}
          onKeyDown={e => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); }}
          onTouchStart={e => setTouchX(e.touches[0]?.clientX ?? null)}
          onTouchEnd={e => { const x = e.changedTouches[0]?.clientX;
            if (touchX !== null && x !== undefined && Math.abs(x - touchX) > 40) step(x < touchX ? 1 : -1);
            setTouchX(null); }}>
          <Image className="cardPhoto" src={frame.src} alt={frame.alt} fill unoptimized
            sizes="(max-width: 900px) 100vw, 560px" style={{ objectPosition: frame.position }} />
          {listing.sourceUrl && (
            <a className="gallerySourceButton" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer"
              aria-label={`Source: open original listing on ${sourceDomain} in a new tab`}>Source ↗</a>)}
          {frames.length > 1 && <>
            <button type="button" className="galleryArrow prev" aria-label="Previous photo" onClick={() => step(-1)}>‹</button>
            <button type="button" className="galleryArrow next" aria-label="Next photo" onClick={() => step(1)}>›</button>
            <span className="galleryCount">{(photoIdx % frames.length) + 1} / {frames.length}</span>
            <span className="galleryDots">{frames.map((_, i) => (
              <button key={i} type="button" aria-label={`Photo ${i + 1}`}
                className={i === photoIdx % frames.length ? "dot active" : "dot"}
                onClick={() => setPhotoIdx(i)} />))}</span>
          </>}
          {listing.illustrative && <span className="photoLabel">Illustrative listing — not live</span>}
          {listing.observationKind === "public_source" && !approved.length && <>
            <span className="suburbOverlay" aria-hidden="true"><small>Neighbourhood</small>{listing.suburb}</span>
            <span className="photoLabel">{listing.city && listing.city !== "Melbourne"
              ? `${listing.city} city photo — illustrative, not the suburb or property`
              : "Neighbourhood photo — illustrative, not the property"}</span></>}
          {approved.length > 0 && <span className="photoLabel">Poster-supplied photos{frame.credit ? ` · ${frame.credit}` : ""}</span>}
        </div>); })()}
      <div className="cardBody">{promoted && <span className="adLabel">PROMOTED</span>}
        <button type="button" className="cardToggle" onClick={() => setOpen(!open)} aria-expanded={open}>
          <h3>{cleanTitle(listing)}</h3>
        </button>
        <p className="price">${Math.round(trueCost)}<span className="perWeek">/week</span>{" "}
          <span>{listing.billsIncluded ? "incl. bills" : listing.billsUnknown ? `bills not stated · rent $${listing.rentPerWeek} + ~$${listing.estimatedBillsPerWeek ?? 35} est.` : `incl. est. bills · rent $${listing.rentPerWeek} + ~$${listing.estimatedBillsPerWeek ?? 35}`}</span></p>
        <p className="cardMeta">{TYPE_LABELS[listing.type]} · {listing.suburb}</p>
        <p className="compactSpecs">
          <span title="Estimated distance to nearest public transport stop or station"
            aria-label={listing.nearestPtDistanceKm === undefined
              ? "Distance to nearest public transport stop or station not stated"
              : `Estimated distance to nearest public transport stop or station ${listing.nearestPtDistanceKm.toFixed(1)} kilometres`}>
            <SpecIcon kind="pt" />{nearestPtLabel}</span>
          <span title={`Estimated public transport time to ${anchor.name}`}
            aria-label={`Estimated public transport time to ${anchor.name} ${listing.ptMinutes ?? "not stated"} minutes`}>
            <SpecIcon kind="uni" />{listing.ptMinutes ?? "—"} min</span>
          <span aria-label={`${bedLabel}, ${listing.bathrooms ?? "not stated"} bathrooms`}><SpecIcon kind="bed" />{listing.bedrooms === 0 ? "Studio" : listing.bedrooms ?? "—"} · {listing.bathrooms ?? "—"}</span>
          <span aria-label={`Available ${availableLabel}`}><SpecIcon kind="date" />{availableLabel === "Not stated" ? "—" : availableLabel}</span>
        </p>
        <p className="cardMeta honestyLine">{listing.illustrative
          ? "Illustrative — not a real listing"
          : listing.observationKind === "public_source"
            ? `Research listing · checked ${fresh.checkedDate ?? "date unknown"} · ${fresh.state === "expired" ? "recheck overdue" : fresh.state === "stale" ? "stale — recheck at source" : `recheck by ${fresh.expiresDate}`}`
            : `Poster listing · checked ${fresh.checkedDate ?? "date unknown"} · recheck by ${fresh.expiresDate}`}</p>
        <div className="cardFooter">
          <button type="button" className="heartBtn" onClick={() => short.toggle(listing.id)}
            aria-pressed={short.ids.includes(listing.id)}
            aria-label={short.ids.includes(listing.id) ? "Remove from shortlist" : "Save to shortlist"}>
            <Heart filled={short.ids.includes(listing.id)} /></button>
          <button type="button" className={compare.ids.includes(listing.id) ? "compareBtn active" : "compareBtn"}
            onClick={() => {
              if (!compare.ids.includes(listing.id) && compare.ids.length >= COMPARE_CAP) {
                setCompareNote(`Compare holds up to ${COMPARE_CAP} places — remove one first.`); return;
              }
              setCompareNote(""); compare.toggle(listing.id, COMPARE_CAP);
            }} aria-pressed={compare.ids.includes(listing.id)}>
            {compare.ids.includes(listing.id) ? "Comparing" : "Compare"}</button>
          <button type="button" className="chevWrap" aria-label={open ? "Collapse details" : "Expand details"} aria-expanded={open} onClick={() => setOpen(!open)}><Chevron open={open} /></button>
        </div>
        {compareNote && <p className="cardWarn" role="status">{compareNote}</p>}
        {open && (
          <div className="expanded">
        <p className="cardMeta">{(listing.ptMode ?? "PT").replace(" (est.)", "")} · {stayLabel}</p>
        <p className="cardMeta">Nearest PT {listing.nearestPtDistanceKm === undefined
          ? "distance not stated (walk-to-campus estimate)"
          : `~${listing.nearestPtDistanceKm.toFixed(1)} km away (estimated suburb-level walk to stop/station, not measured from the exact address)`}
          {listing.nearestPtStop ? ` · ${listing.nearestPtStop.replace(" [fixture]", "")}` : ""}.
          {" "}PT to {anchor.name}: ~{listing.ptMinutes ?? "—"} min (estimate, not live timetable data).</p>
        <p className="subtitle">{subtitleFor(listing)}{listing.genderSplit === "F" ? " · Women only (per source)" : listing.genderSplit === "M" ? " · Men only (per source)" : ""}</p>
        {listing.listedAddress && <p className="cardMeta">{listing.sourceUrl
          ? <a className="sourceLink" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer">{listing.listedAddress} ↗</a>
          : listing.listedAddress} <span>(as listed)</span></p>}
        <p className="cardMeta"><span className={`trustChip trust-${trust.tier}`}>{trust.label}</span>
          {isNew && <span className="newBadge">New since your last visit</span>}</p>
        <p className="cardMeta">{fresh.label}</p>
        <p className="cardMeta">{arrangementLabel(listing)}</p>
        <p className="cardMeta">{accuracyLabel(listing)}</p>
        {caution?.label && <p className="cardWarn" role="note">{caution.label}</p>}
        {listing.sourceUrl && <p className="cardMeta">Source: {sourceLink} · <a className="sourceLink" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer">{sourceDomain} ↗</a></p>}
        {fit && <p className={fit.status === "fits" ? "cardMeta fitOk" : "cardWarn"}>
          {fit.label} — {fit.reason}</p>}
        {listing.riskFlags.length > 0 && (
          <p className="cardWarn">Risk flagged — inspect in person, never prepay.</p>)}

            {(suburbCentre(listing.suburb, listing.city) || listing.latitude !== undefined) && (
              <div className="mapBox">
                <button type="button" className="compareBtn" aria-expanded={mapOpen}
                  onClick={() => setMapOpen(!mapOpen)}>{mapOpen ? "Hide map"
                    : pinPrecision(listing) === "exact" ? `Show map — ${listing.listedAddress}`
                    : pinPrecision(listing) === "street" ? `Show map — ${listing.listedAddress} (street)`
                    : `Show map — ${listing.suburb} (approximate)`}</button>
                {mapOpen && (() => { const precision = pinPrecision(listing);
                  const [lat, lon] = precision !== "suburb" && listing.latitude !== undefined && listing.longitude !== undefined
                    ? [listing.latitude, listing.longitude] : suburbCentre(listing.suburb, listing.city)!;
                  const anchor = ANCHOR_CENTRES[campus];
                  return (<>
                    <iframe className="mapFrame"
                      title={precision === "exact" ? `Map pin at ${listing.listedAddress}, as listed`
                        : `Map of ${listing.suburb}, approximate suburb centre`}
                      src={osmEmbedUrl(lat, lon, precision === "exact" ? 0.008 : 0.035)} loading="lazy" />
                    <p className="muted small">{precision === "exact"
                      ? <>Pin at <strong>{listing.listedAddress}</strong>, exact address as listed
                          {listing.geocodeSource ? ` (geocoded via ${listing.geocodeSource})` : ""}.</>
                      : precision === "street"
                        ? <>Listed on {listing.listedAddress}; pin is approximate, exact address not listed.</>
                        : <>Pin is the approximate centre of {listing.suburb}, not the exact address.</>}
                      {anchor && <> Anchor is {listing.distanceKm ?? "—"} km away, about {listing.ptMinutes ?? "—"} min by PT (estimate).</>}
                      {" "}<a href={osmLinkUrl(lat, lon)} target="_blank" rel="noopener noreferrer">Open larger map ↗</a>
                      {" "}· Map data © OpenStreetMap contributors</p>
                  </>); })()}
              </div>)}
            {(listing.householdCount !== undefined || listing.ageRange || listing.genderSplit) && (
              <div className="household">
                {listing.householdCount !== undefined && (
                  <span><Person /> <strong aria-label={`${listing.householdCount} people living there`}>{listing.householdCount}</strong></span>)}
                {listing.ageRange && <span><Clock /> <strong>{listing.ageRange}</strong></span>}
                {listing.genderSplit && <strong>{listing.genderSplit === "F" ? "Women only"
                  : listing.genderSplit === "M" ? "Men only" : listing.genderSplit}</strong>}
              </div>
            )}
            <dl className="specList">
              {listing.listedAddress && <div><dt>Address</dt><dd>{listing.sourceUrl
                ? <a className="sourceLink" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer">{listing.listedAddress} ↗</a>
                : listing.listedAddress} (as listed)</dd></div>}
              <div><dt>Bond</dt><dd>{listing.bond === undefined ? "Not stated"
                : listing.bond === 0 ? "$0" : `$${listing.bond}`}</dd></div>
              <div><dt>Move-in cash</dt><dd>{cost.upfrontHigh === null
                ? `${money(cost.upfrontLow)} + bond` : money(cost.upfrontHigh)}</dd></div>
              {listing.sourceUrl && <div><dt>Source</dt><dd>{sourceLink}<br />
                <a className="sourceUrl" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer">{sourceDomain} ↗</a></dd></div>}
            </dl>
            {missing.length > 0 && <p className="muted small">Not stated: {missing.map(m => m.label.toLowerCase()).join(", ")}.</p>}
            <details className="secondaryDetails">
              <summary>Stay cost, price context and enquiry</summary>
              <div className="stayPicker" role="group" aria-label="Stay length in weeks">
                {STAY_WEEK_OPTIONS.map(w => (
                  <button key={w} type="button" aria-pressed={stayWeeks === w}
                    className={stayWeeks === w ? "stayBtn active" : "stayBtn"}
                    onClick={() => setStayWeeks(w)}>{w} weeks</button>))}
              </div>
              <p>{stayWeeks}-week total {range(cost.totalLow, cost.totalHigh)}.</p>
              {context && <p className="muted small">{context.label}</p>}
              <label className="enquiryLabel">Ask the poster
                <textarea readOnly rows={Math.min(8, 4 + missing.length)} value={enquiryText(listing)}
                  aria-label="Copyable enquiry text" /></label>
              <button type="button" className="compareBtn" onClick={copyEnquiry}>Copy enquiry</button>
              {copied && <p role="status" className="muted small">{copied}</p>}
              <p className="photoCredit">{listing.city && listing.city !== "Melbourne"
                ? `${listing.city} city photo` : "Neighbourhood photo"} — illustrative, not the property:{" "}
                <a href={photoFor(listing.suburb, seed, listing.city).filePage} target="_blank"
                rel="noopener noreferrer">{photoFor(listing.suburb, seed, listing.city).credit}</a>.
                Real listing photographs are only at the source — Roost never copies them.</p>
            </details>
            <div className="handoffBox">
              <h4>Before you enquire</h4>
              <p className="muted small">{trust.detail}</p>
              <ul className="handoffList">
                <li>Open the source and confirm it is still available at the stated price.</li>
                <li>Check the real photos and exact address there — the photo here is licensed
                  {listing.city && listing.city !== "Melbourne" ? ` ${listing.city} city` : " neighbourhood"} photography.</li>
                <li>Inspect in person (or live video) before paying bond or rent to anyone.</li>
              </ul>
              <div className="reportRow">
                <button type="button" className="compareBtn" onClick={() => report("gone")}>Report gone</button>
                <button type="button" className="compareBtn" onClick={() => report("wrong_price")}>Report wrong price</button>
              </div>
              {reportNote && <p className="muted small" role="status">{reportNote}</p>}
            </div>
            {listing.riskFlags.length > 0 && <p className="warn" role="alert">Risk flags: {listing.riskFlags.join(", ")}.
              Never pay bond or rent before inspecting and verifying identity and right to rent. Roost never takes payments.</p>}
            {!listing.illustrative && listing.observationKind !== "public_source" && (
              <div className="relayBox">
                <h4>Message via Roost relay</h4>
                <p className="muted">No public emails or phone numbers. Your reply address is used only for the relay.</p>
                <label>Your email<input type="email" value={reply} onChange={e => setReply(e.target.value)} /></label>
                <label>Message<textarea value={msg} onChange={e => setMsg(e.target.value)} rows={3} /></label>
                <button type="button" className="primaryBtn" onClick={() => post("/api/enquiries", { id: listing.id, message: msg, replyTo: reply })}>Send via relay</button>
                <button type="button" className="linkBtn" onClick={() => post("/api/report", { id: listing.id, reason: "reported from listing card" })}>Report this listing</button>
                {note && <p role="status">{note}</p>}
              </div>
            )}
            {sourceNote && <p className="sourceNote" role="status">{sourceNote}</p>}
          </div>
        )}
      </div>
      {open && (listing.sourceUrl
        ? <a className="viewSource" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer">Source · {sourceDomain} ↗</a>
        : <button type="button" className="viewSource" onClick={() => setSourceNote(listing.illustrative
            ? "Illustrative listing — in the live product this opens the original post. Nothing here is available to rent."
            : "Direct listing — there is no external post. Message the poster through the Roost relay above.")}>Source</button>)}
    </article>
  );
}
