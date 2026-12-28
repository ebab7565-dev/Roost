"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { decodeShortlistShare, encodeShortlistShare, enquiryPack, type ListingRecord } from "@roost/core";
import ListingCard, { useStoredIds } from "../ListingCard";

function readNotes(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem("roost-shortlist-notes") ?? "{}");
    return parsed && typeof parsed === "object" ? parsed as Record<string, string> : {};
  } catch { return {}; }
}

export default function ShortlistPage() {
  const [all, setAll] = useState<ListingRecord[]>([]);
  const [packNote, setPackNote] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { ids: shortIds } = useStoredIds("roost-shortlist");
  const compare = useStoredIds("roost-compare");
  const [sharedIds, setSharedIds] = useState<string[]>([]);
  useEffect(() => {
    // Shared shortlist link (?share=id,id): ids only, never notes/contact.
    requestAnimationFrame(() => setSharedIds(decodeShortlistShare(new URLSearchParams(window.location.search).get("share"))));
    fetch("/api/listings?illustrative=1").then(r => r.json())
      .then(d => { setAll(d.listings ?? []); setNotes(readNotes()); });
  }, []);
  const viewingShared = sharedIds.length > 0;
  const short = all.filter(l => (viewingShared ? sharedIds : shortIds).includes(l.id));
  const copyPack = async () => {
    try {
      await navigator.clipboard.writeText(enquiryPack(short));
      setPackNote("Enquiry pack copied — summaries, source links and questions for every saved place. Paste it wherever you keep notes; Roost sends nothing.");
    } catch { setPackNote("Copy failed — your browser blocked clipboard access."); }
  };
  const copyShareLink = async () => {
    const url = `${window.location.origin}/shortlist?share=${encodeShortlistShare(shortIds)}`;
    try { await navigator.clipboard.writeText(url);
      setPackNote("Share link copied — it carries listing ids only, never your notes or contact details. Anyone with the link can view this shortlist.");
    } catch { setPackNote(`Copy this share link: ${url}`); }
  };
  const downloadPack = () => {
    const blob = new Blob([enquiryPack(short)], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "roost-enquiry-pack.txt"; a.click();
    URL.revokeObjectURL(a.href);
    setPackNote("Enquiry pack downloaded — summaries, source links and questions. Roost sends nothing.");
  };
  const setNote = (id: string, value: string) => {
    const next = { ...notes, [id]: value };
    setNotes(next);
    try { localStorage.setItem("roost-shortlist-notes", JSON.stringify(next)); } catch { /* device-only */ }
  };
  return (
    <section className="results">
      <div className="resultsHead">
        <div><h1 className="pageTitle">Shortlist</h1>
          <p className="muted">{short.length} saved place{short.length === 1 ? "" : "s"} · {viewingShared ? "shared shortlist (view only)" : "saved on this device only until accounts exist"}</p></div>
        <div className="shortlistActions">
          {short.length > 0 && <button type="button" className="compareBtn" onClick={copyPack}>
            Copy enquiry pack ({short.length})</button>}
          {short.length > 0 && <button type="button" className="compareBtn" onClick={downloadPack}>
            Download enquiry pack</button>}
          {!viewingShared && short.length > 0 && <button type="button" className="compareBtn" onClick={copyShareLink}>
            Copy share link</button>}
          {short.length >= 2 && <Link className="primaryBtn" href="/compare"
            onClick={() => compare.setIds(shortIds.slice(0, 4))}>Compare these</Link>}
        </div>
      </div>
      {packNote && <p className="muted small" role="status">{packNote}</p>}
      {short.length === 0 ? (
        <div className="emptyState"><h2>Your shortlist is empty.</h2>
          <p className="muted">Tap the heart on any place and it will be kept here, ready to compare.</p>
          <Link className="primaryBtn" href="/search">Browse all places</Link></div>
      ) : <div className="grid shortlistGrid">{short.map(l => (
        <div key={l.id} className="shortlistItem">
          <ListingCard listing={l} />
          <label className="noteLabel">Your note (this device only)
            <textarea rows={2} value={notes[l.id] ?? ""}
              placeholder="e.g. Asked about bills 28 Dec; inspection Sat 10am"
              onChange={e => setNote(l.id, e.target.value)} /></label>
        </div>))}</div>}
    </section>
  );
}
