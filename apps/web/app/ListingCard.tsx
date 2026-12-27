"use client";
import { useState, useSyncExternalStore } from "react";
import { STAY_WEEK_OPTIONS, TYPE_LABELS, accuracyLabel, dateFit, enquiryText, freshness,
  freshnessScoreFor, missingFields, priceContext, stayCost, toggleId, trueWeeklyCost,
  COMPARE_CAP, type ListingRecord, type PriceSampleItem } from "@roost/core";
import Image from "next/image";
import ListingPhoto, { galleryFor, photoFor } from "./ListingPhoto";
import { ANCHOR_CENTRES, SUBURB_CENTRES, osmEmbedUrl, osmLinkUrl } from "./geo";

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
  sample?: PriceSampleItem[]; campusSlug?: string;
  moveIn?: string; moveOut?: string;
}
export default function ListingCard({ listing, sample, campusSlug, moveIn, moveOut }: ListingCardProps) {
  const [open, setOpen] = useState(false);
  const [sourceNote, setSourceNote] = useState(""); const [compareNote, setCompareNote] = useState("");
  const [msg, setMsg] = useState(""); const [reply, setReply] = useState(""); const [note, setNote] = useState("");
  const [stayWeeks, setStayWeeks] = useState<number>(26);
  const [copied, setCopied] = useState(""); const [photoIdx, setPhotoIdx] = useState(0);
  const [mapOpen, setMapOpen] = useState(false); const [touchX, setTouchX] = useState<number | null>(null);
  const missing = missingFields(listing);
  const cost = stayCost(listing, stayWeeks);
  const campus = campusSlug ?? listing.campusSlug ?? "monash-clayton";
  const context = sample ? priceContext(listing, sample, campus) : null;
  const fresh = freshness(listing);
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
  const seed = [...listing.suburb].reduce((a, c) => a + c.charCodeAt(0), 0);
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
    <article className={open ? "card lifted" : "card"}
      onClick={e => {
        if ((e.target as HTMLElement).closest("button,a,input,textarea,select,label,details")) return;
        if (window.getSelection()?.toString()) return;
        setOpen(!open);
      }}
      onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      <div className="photo">
        <ListingPhoto seed={seed} suburb={listing.suburb} />
        {listing.illustrative && <span className="photoLabel">Illustrative listing — not live</span>}
        {listing.observationKind === "public_source" && <span className="photoLabel">Real source · {sourceLink} · photo illustrative</span>}
      </div>
      <div className="cardBody">
        <button type="button" className="cardToggle" onClick={() => setOpen(!open)} aria-expanded={open}>
          <h3>{cleanTitle(listing)}</h3>
          <span className="subtitle">{subtitleFor(listing)}</span>
        </button>
        <p className="price">${Math.round(trueCost)}<span className="perWeek">/week</span>{" "}
          <span>{listing.billsIncluded ? "incl. bills" : `incl. est. bills · rent $${listing.rentPerWeek} + ~$${listing.estimatedBillsPerWeek ?? 35}`}</span></p>
        <dl className="specTable">
          <div><dt>PT to campus</dt><dd>{listing.ptMinutes ?? "—"} min · {(listing.ptMode ?? "PT").replace(" (est.)", "")}</dd></div>
          <div><dt>Distance</dt><dd>{listing.distanceKm ?? "—"} km</dd></div>
          <div><dt>Bed / bath</dt><dd>{bedLabel} · {listing.bathrooms ?? "—"} bath</dd></div>
          <div><dt>Available</dt><dd>{availableLabel} · {stayLabel}</dd></div>
        </dl>
        <p className="cardMeta">{TYPE_LABELS[listing.type]} · {listing.suburb}
          {listing.genderSplit === "F" ? " · Women only (per source)"
            : listing.genderSplit === "M" ? " · Men only (per source)" : ""}</p>
        <p className="cardMeta">{accuracyLabel(listing)}</p>
        {listing.sourceUrl && <p className="cardMeta">Source: {sourceLink} · <a className="sourceLink" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer">{sourceDomain} ↗</a></p>}
        {fit && <p className={fit.status === "fits" ? "cardMeta fitOk" : "cardWarn"}>
          {fit.label} — {fit.reason}</p>}
        {listing.riskFlags.length > 0 && (
          <p className="cardWarn">Risk flagged — inspect in person, never prepay.</p>)}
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
            {(() => { const gallery = galleryFor(seed); const photo = gallery[photoIdx % gallery.length]!;
              const step = (d: number) => setPhotoIdx(i => (i + d + gallery.length) % gallery.length);
              return (
              <div className="gallery" tabIndex={0} role="group" aria-label="Photo gallery, illustrative suburb photography"
                onKeyDown={e => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); }}
                onTouchStart={e => setTouchX(e.touches[0]?.clientX ?? null)}
                onTouchEnd={e => { const x = e.changedTouches[0]?.clientX;
                  if (touchX !== null && x !== undefined && Math.abs(x - touchX) > 40) step(x < touchX ? 1 : -1);
                  setTouchX(null); }}>
                <Image className="galleryPhoto" src={photo.src} alt={`${photo.alt} (illustrative suburb photography, not this ${listing.suburb} property)`}
                  fill unoptimized sizes="(max-width: 900px) 100vw, 560px" style={{ objectPosition: photo.position }} />
                <button type="button" className="galleryArrow prev" aria-label="Previous photo" onClick={() => step(-1)}>‹</button>
                <button type="button" className="galleryArrow next" aria-label="Next photo" onClick={() => step(1)}>›</button>
                <span className="galleryCount">{(photoIdx % gallery.length) + 1} / {gallery.length}</span>
                <span className="galleryDots">{gallery.map((_, i) => (
                  <button key={i} type="button" aria-label={`Photo ${i + 1}`}
                    className={i === photoIdx % gallery.length ? "dot active" : "dot"}
                    onClick={() => setPhotoIdx(i)} />))}</span>
                <span className="photoLabel">Illustrative suburb photography — not this property</span>
              </div>); })()}
            {SUBURB_CENTRES[listing.suburb] && (
              <div className="mapBox">
                <button type="button" className="compareBtn" aria-expanded={mapOpen}
                  onClick={() => setMapOpen(!mapOpen)}>{mapOpen ? "Hide map" : `Show map — ${listing.suburb} (approximate)`}</button>
                {mapOpen && (() => { const [lat, lon] = SUBURB_CENTRES[listing.suburb]!;
                  const anchor = ANCHOR_CENTRES[campus];
                  return (<>
                    <iframe className="mapFrame" title={`Map of ${listing.suburb}, approximate suburb centre`}
                      src={osmEmbedUrl(lat, lon)} loading="lazy" />
                    <p className="muted small">Pin is the approximate centre of {listing.suburb}, not the exact address.
                      {anchor && <> Anchor is {listing.distanceKm ?? "—"} km away, about {listing.ptMinutes ?? "—"} min by PT (estimate).</>}
                      {" "}<a href={osmLinkUrl(lat, lon)} target="_blank" rel="noopener noreferrer">Open larger map ↗</a>
                      {" "}· Map data © OpenStreetMap contributors</p>
                  </>); })()}
              </div>)}
            <p>{listing.description ?? "No description provided."}</p>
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
              <div><dt>Bond</dt><dd>{listing.bond === undefined ? "Not stated"
                : listing.bond === 0 ? "$0 (no bond per source)" : `$${listing.bond}`}</dd></div>
              <div><dt>Stay</dt><dd>{availableLabel} · {stayLabel}</dd></div>
              <div><dt>Distance</dt><dd>{listing.distanceKm ?? "—"} km to campus</dd></div>
              <div><dt>PT estimate</dt><dd>{listing.ptMinutes ?? "—"} min
                {listing.ptWalkMinutes !== undefined && <> (walk {listing.ptWalkMinutes} + wait {listing.ptWaitMinutes} + ride {listing.ptRideMinutes})</>}
                {" "}· {listing.ptBasis === "estimate_rough_distance"
                  ? "rough estimate from suburb-to-campus distance, not live PTV data"
                  : "fixture timetable estimate, not live PTV data"}</dd></div>
              <div><dt>Consent</dt><dd>Sublet/transfer: {listing.consentStatus.replaceAll("_", " ")}</dd></div>
              <div><dt>Freshness</dt><dd>{freshnessScoreFor(listing)}/100 · checked {listing.lastConfirmedAt.slice(0, 10)}</dd></div>
              <div><dt>Source</dt><dd>{listing.illustrative ? "Illustrative seed" : listing.observationKind === "public_source" && listing.sourceUrl
                ? <>{sourceLink} · checked {(listing.sourceCheckedAt ?? "").slice(0,10)} · {listing.confidence} confidence · staging observation, verify on source before relying<br />
                    <a className="sourceUrl" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer">{listing.sourceUrl} ↗</a></>
                : "Direct listing on Roost"}</dd></div>
              {listing.observationNotes && (
                <div><dt>Source caveats</dt><dd>{listing.observationNotes}</dd></div>)}
            </dl>
            <section className="featureBox" aria-label="Stay cost">
              <h4>What a stay costs</h4>
              <div className="stayPicker" role="group" aria-label="Stay length in weeks">
                {STAY_WEEK_OPTIONS.map(w => (
                  <button key={w} type="button" aria-pressed={stayWeeks === w}
                    className={stayWeeks === w ? "stayBtn active" : "stayBtn"}
                    onClick={() => setStayWeeks(w)}>{w} weeks</button>))}
              </div>
              <dl className="specList">
                <div><dt>{stayWeeks}-week total</dt><dd>{range(cost.totalLow, cost.totalHigh)}</dd></div>
                <div><dt>Move-in cash</dt><dd>{cost.upfrontHigh === null
                  ? `${money(cost.upfrontLow)} + bond (not stated)` : money(cost.upfrontHigh)}</dd></div>
              </dl>
              <p className="muted small">{cost.notes.join(" ")}</p>
            </section>
            {context && (
              <section className="featureBox" aria-label="Price context and freshness">
                <h4>Price context</h4>
                <p>{context.label}</p>
                <p className="muted small">Freshness: {fresh.label}</p>
              </section>)}
            <section className="featureBox" aria-label="What is missing">
              <h4>What&rsquo;s missing</h4>
              {missing.length === 0
                ? <p>Nothing obvious — this listing states bills, bond, dates and household.</p>
                : <ul className="missingList">{missing.map(m => <li key={m.key}>{m.label} — not stated</li>)}</ul>}
              <label className="enquiryLabel">Ask the poster
                <textarea readOnly rows={Math.min(10, 4 + missing.length)} value={enquiryText(listing)}
                  aria-label="Copyable enquiry text" /></label>
              <button type="button" className="compareBtn" onClick={copyEnquiry}>Copy enquiry</button>
              {copied && <p role="status" className="muted small">{copied}</p>}
            </section>
            <p className="photoCredit">Photo: <a href={photoFor(seed).filePage} target="_blank"
              rel="noopener noreferrer">{photoFor(seed).credit}</a>. Illustrative suburb
              photography — not this property.</p>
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
        ? <a className="viewSource" href={listing.sourceUrl} target="_blank" rel="noopener noreferrer">View source on {sourceDomain} ↗</a>
        : <button type="button" className="viewSource" onClick={() => setSourceNote(listing.illustrative
            ? "Illustrative listing — in the live product this opens the original post. Nothing here is available to rent."
            : "Direct listing — there is no external post. Message the poster through the Roost relay above.")}>View source</button>)}
    </article>
  );
}
