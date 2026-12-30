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
        <option value="lease_transfer">Lease transfer</option><option value="homestay">Spare room / homestay</option>
        <option value="studio">Studio</option><option value="whole_property">Whole property</option></select></label>
      <label>Max per week<select name="max" defaultValue="">
        <option value="">Any budget</option><option value="250">Up to $250</option>
        <option value="300">Up to $300</option><option value="400">Up to $400</option><option value="500">Up to $500</option></select></label>
      <button type="submit">Search</button>
      <details className="refine"><summary>Refine</summary>
        <div className="refineGrid">
        <label>Move-in date<input type="date" name="moveIn" /></label>
        <label>Available by<input type="date" name="availableBy" /></label>
        <label>Max people<input type="number" name="maxHousehold" min="1" max="20" placeholder="Any" /></label>
        <label>Min stay (weeks)<input type="number" name="minLease" min="1" placeholder="Any" /></label>
        <label>Max commute (min)<input type="number" name="maxPt" min="5" step="5" placeholder="Any" /></label>
        <label>Household mix<select name="household" defaultValue="any"><option value="any">Any</option><option value="M+F">M+F</option><option value="F">F</option><option value="M">M</option></select></label>
        <label className="check"><input type="checkbox" name="furnished" value="1" /> Furnished</label>
        <label className="check"><input type="checkbox" name="ensuite" value="1" /> Ensuite</label>
        <label className="check"><input type="checkbox" name="billsIncluded" value="1" /> Bills included</label>
        </div>
        <p className="muted small">Unknown details never pass a must-have filter.</p>
      </details>
    </form>
  );
}
