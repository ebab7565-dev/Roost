"use client";
import { useCallback, useEffect, useState } from "react";
import { TYPE_LABELS, trueWeeklyCost, type ListingRecord, type WantedPost } from "@roost/core";
import DemoNotice from "../DemoNotice";
interface Queue { pending: ListingRecord[]; wantedPending: WantedPost[];
  photoQueue?: { listingId: string; title: string; suburb: string;
    photos: { storageKey: string; alt: string; rightsBasis: string; licenceRef?: string;
      attested?: boolean; photoHash?: string; sortOrder: number; isCover?: boolean }[] }[]; audit: { id:string; at:string; actor:string; event:string; listingId?:string; targetType?:string; targetId?:string; detail?:string }[]; reports: { id:string; targetType?:string; targetId?:string; listingId?:string; reason:string; at:string }[]; }
const EMPTY_QUEUE: Queue = { pending: [], wantedPending: [], audit: [], reports: [] };
export default function ModeratePage() {
  const [q, setQ] = useState<Queue>(EMPTY_QUEUE);
  const load = useCallback(() => { fetch("/api/moderation").then(r => r.json()).then(d => setQ(d.pending ? { ...EMPTY_QUEUE, ...d } : EMPTY_QUEUE)); }, []);
  useEffect(load, [load]);
  const act = async (id: string, action: string, targetType: "listing" | "wanted" = "listing") => {
    await fetch("/api/moderation", { method:"POST", headers:{ "content-type":"application/json" }, body: JSON.stringify({ id, action, targetType }) });
    load();
  };
  return (
    <section className="results">
      <h1>Moderation queue</h1>
      <DemoNotice action="Moderation" />
      <p className="warn">Dev only — no moderator auth in Phase 1, so this queue is disabled unless the server runs locally with NESTEGG_ALLOW_DEV_MODERATION=1 (never in production). Production requires a moderator role, and bans/appeals stay human-owned.</p>
      <h2>Listings ({q.pending.length})</h2>
      {q.pending.length === 0 && <p>Listing queue is empty. Submit a listing via Post a listing.</p>}
      {q.pending.map(l => (
        <article key={l.id} className="previewBox">
          <h3>{l.title}</h3>
          <p>{TYPE_LABELS[l.type]} · {l.suburb} · ${trueWeeklyCost(l)}/week true cost · bond ${l.bond ?? "—"} ·
            consent {l.consentStatus.replaceAll("_", " ")} · rights {l.rightsStatus.replaceAll("_", " ")} · status {l.status.replaceAll("_", " ")} · reports {l.reportCount ?? 0}</p>
          <p>{l.description}</p>
          {l.riskFlags.length > 0 && <p className="warn">Risk flags: {l.riskFlags.join(", ")}{l.duplicateOf ? ` · possible duplicate of ${l.duplicateOf}` : ""}</p>}
          <p className="muted">Expires {l.expiresAt.slice(0,10)} unless reconfirmed (rooms/sublets 7 days, others 14).</p>
          <div className="cardActions">
            <button type="button" className="primaryBtn" onClick={() => act(l.id, "approve")}>Approve &amp; publish</button>
            <button type="button" onClick={() => act(l.id, "request_changes")}>Request changes</button>
            <button type="button" onClick={() => act(l.id, "reject")}>Reject</button>
            <button type="button" onClick={() => act(l.id, "remove")}>Remove</button>
          </div>
        </article>
      ))}
      <h2>Photo moderation queue ({(q.photoQueue ?? []).reduce((n, x) => n + x.photos.length, 0)})</h2>
      {(q.photoQueue ?? []).length === 0 && <p className="muted">No photos awaiting moderation.
        Only rights-cleared photos enter here: direct upload, consented relay, partner licence, or manual rights record.</p>}
      {(q.photoQueue ?? []).map(x => (
        <article key={x.listingId} className="previewBox">
          <h3>{x.title} · {x.suburb}</h3>
          {x.photos.map((p, i) => <p key={i} className="muted">
            {p.isCover ? "Cover · " : ""}#{p.sortOrder + 1} {p.alt} · basis {p.rightsBasis.replaceAll("_", " ")}
            {p.licenceRef ? ` · licence ${p.licenceRef}` : ""}{p.attested ? " · attested" : ""}
            {p.photoHash ? ` · sha256 ${p.photoHash.slice(0, 12)}…` : ""} · {p.storageKey}</p>)}
          <p className="muted small">Approving the listing above approves its photos; rejecting rejects them.</p>
        </article>))}
      <h2>Room-wanted posts ({q.wantedPending.length})</h2>
      {q.wantedPending.length === 0 && <p className="muted">Wanted queue is empty.</p>}
      {q.wantedPending.map(w => (
        <article key={w.id} className="previewBox">
          <p><strong>Up to ${w.maxTrueCost}/week</strong> · {w.suburbs.join(", ") || "any suburb"} · {w.types.join(", ")}
            {w.moveInBy ? ` · by ${w.moveInBy}` : ""} · status {w.status.replaceAll("_", " ")} · reports {w.reportCount ?? 0}</p>
          {w.notes && <p>{w.notes}</p>}
          {w.householdPref && <p className="muted">Household preference: {w.householdPref}</p>}
          <p className="muted">Expires {w.expiresAt.slice(0,10)} (14 days from approval once published).</p>
          <div className="cardActions">
            <button type="button" className="primaryBtn" onClick={() => act(w.id, "approve", "wanted")}>Approve &amp; publish</button>
            <button type="button" onClick={() => act(w.id, "request_changes", "wanted")}>Request changes</button>
            <button type="button" onClick={() => act(w.id, "reject", "wanted")}>Reject</button>
            <button type="button" onClick={() => act(w.id, "remove", "wanted")}>Remove</button>
          </div>
        </article>
      ))}
      <h2>Reports</h2>
      {q.reports.length === 0 ? <p className="muted">None.</p> : q.reports.map(r => <p key={r.id}>{r.at.slice(0,10)} · {r.targetType ?? "listing"} {r.targetId ?? r.listingId} · {r.reason}</p>)}
      <h2>Audit log</h2>
      {q.audit.map(a => <p key={a.id} className="muted">{a.at} · {a.actor} · {a.event}{a.detail ? ` · ${a.detail}` : ""}</p>)}
    </section>
  );
}
