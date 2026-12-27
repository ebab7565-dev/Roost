"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { ListingRecord } from "@nestegg/core";
import ListingCard, { useStoredIds } from "../ListingCard";
export default function ShortlistPage() {
  const [all, setAll] = useState<ListingRecord[]>([]);
  const { ids: shortIds } = useStoredIds("nestegg-shortlist");
  const compare = useStoredIds("nestegg-compare");
  useEffect(() => {
    fetch("/api/listings?illustrative=1").then(r => r.json()).then(d => setAll(d.listings ?? []));
  }, []);
  const short = all.filter(l => shortIds.includes(l.id));
  return (
    <section className="results">
      <div className="resultsHead">
        <div><h1 className="pageTitle">Shortlist</h1>
          <p className="muted">{short.length} saved place{short.length === 1 ? "" : "s"} · saved on this device only until accounts exist</p></div>
        {short.length >= 2 && <Link className="primaryBtn" href="/compare"
          onClick={() => compare.setIds(shortIds.slice(0, 4))}>Compare these</Link>}
      </div>
      {short.length === 0 ? (
        <div className="emptyState"><h2>Your shortlist is empty.</h2>
          <p className="muted">Tap the heart on any place and it will be kept here, ready to compare.</p>
          <Link className="primaryBtn" href="/search">Browse all places</Link></div>
      ) : <div className="grid shortlistGrid">{short.map(l => <ListingCard key={l.id} listing={l} />)}</div>}
    </section>
  );
}
