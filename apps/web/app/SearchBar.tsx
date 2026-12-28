"use client";
import { useState } from "react";
import { CITIES, anchorsForCity, cityBySlug, type CitySlug } from "./anchors";

export default function SearchBar() {
  const [city, setCity] = useState<CitySlug>("melbourne");
  const [anchor, setAnchor] = useState("monash-clayton");
  const anchors = anchorsForCity(city);
  const campuses = anchors.filter(a => a.kind === "campus");
  const other = anchors.filter(a => a.kind !== "campus");
  return (
    <form className="searchBar" action="/search" method="get">
      <label>City<select name="city" value={city} onChange={e => {
        const c = cityBySlug(e.target.value);
        setCity(c.slug); setAnchor(c.defaultAnchor);
      }}>
        {CITIES.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      </select></label>
      <label>Near<select name="anchor" value={anchor} onChange={e => setAnchor(e.target.value)}>
        {campuses.map(a => <option key={a.slug} value={a.slug}>{a.name}</option>)}
        {other.length > 0 && <optgroup label="Work and hospital">
          {other.map(a => <option key={a.slug} value={a.slug}>{a.name}</option>)}
        </optgroup>}
      </select></label>
      <label>Suburb or stop<input name="q" placeholder="Suburb, station…" /></label>
      <label>Listing type<select name="type" defaultValue="any">
        <option value="any">Any type</option><option value="room">Room</option><option value="sublet">Sublet</option>
        <option value="lease_transfer">Lease transfer</option><option value="homestay">Spare room / homestay</option></select></label>
      <label>Max per week<select name="max" defaultValue="">
        <option value="">Any budget</option><option value="250">Up to $250</option>
        <option value="300">Up to $300</option><option value="400">Up to $400</option><option value="500">Up to $500</option></select></label>
      <button type="submit">Search</button>
      <details className="refine"><summary>Refine</summary>
        <label>Move in by<input type="date" name="availableBy" /></label>
      </details>
    </form>
  );
}
