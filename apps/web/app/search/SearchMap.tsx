"use client";
import { useEffect, useMemo, useRef } from "react";
import { trueWeeklyCost, type ListingRecord } from "@roost/core";
import { suburbCentre } from "../geo";
import "leaflet/dist/leaflet.css";

/** Price colour scale: cheaper greener, pricier redder (Eb, 2026-12-31).
 *  Quintiles of the current result set, so colour is relative to what
 *  is on screen; the legend says so. Label stays readable on every bin. */
export const PRICE_PIN_COLOURS = ["#1e7d46", "#7fb069", "#e8a317", "#e86a17", "#7c1d22"];
export function pricePinColour(cost: number, edges: number[]): string {
  return PRICE_PIN_COLOURS[Math.min(edges.filter(e => cost > e).length, 4)]!;
}
export function quintileEdges(costs: number[]): number[] {
  if (!costs.length) return [];
  const s = [...costs].sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map(q => s[Math.min(s.length - 1, Math.floor(q * s.length))]!);
}
const esc = (s: string) => s.replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
/** Deterministic small offset so same-suburb pins don't stack exactly.
 *  Pins remain suburb-centre approximate and are labelled as such. */
function jitter(id: string): [number, number] {
  let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return [((h % 100) / 100 - 0.5) * 0.012, (((h >> 8) % 100) / 100 - 0.5) * 0.012];
}
const MAX_PINS = 180;

export default function SearchMap({ listings, anchorName, onSelect }:
  { listings: ListingRecord[]; anchorName: string; onSelect: (id: string) => void }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);
  const pins = useMemo(() => listings
    .map(l => {
      const exact = l.latitude !== undefined && l.longitude !== undefined;
      const centre = exact ? [l.latitude!, l.longitude!] as [number, number]
        : suburbCentre(l.suburb, l.city);
      if (!centre) return null;
      const [dLat, dLng] = exact ? [0, 0] : jitter(l.id);
      return { l, lat: centre[0] + dLat, lng: centre[1] + dLng, exact, cost: Math.round(trueWeeklyCost(l)) };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null)
    .slice(0, MAX_PINS), [listings]);
  const edges = useMemo(() => quintileEdges(pins.map(p => p.cost)), [pins]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !hostRef.current || mapRef.current) return;
      const map = L.map(hostRef.current, { scrollWheelZoom: true, zoomControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      hostRef.current.dispatchEvent(new Event("roost:search-map-ready"));
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const L = (await import("leaflet")).default;
      const map = mapRef.current, layer = layerRef.current;
      if (cancelled || !map || !layer) return;
      layer.clearLayers();
      for (const p of pins) {
        const bg = pricePinColour(p.cost, edges);
        const marker = L.marker([p.lat, p.lng], {
          icon: L.divIcon({
            className: "pricePinWrap",
            html: `<span class="pricePin" style="background:${bg}">$${p.cost}</span>`,
            iconSize: [52, 28], iconAnchor: [26, 14],
          }),
          title: `${p.l.suburb} · $${p.cost}/week true cost`,
        });
        marker.bindPopup(`<div class="heatPopup">
          <strong>${esc(p.l.title)}</strong>
          <div><strong>$${p.cost}/week true cost</strong> · rent $${p.l.rentPerWeek} · ${esc(p.l.suburb)}</div>
          <div>${p.l.ptMinutes ?? "—"} min PT to ${esc(anchorName)} (estimate)</div>
          <div class="muted">${p.exact ? "Exact address as listed" : "Pin approximate (suburb centre)"} · Research listing, not poster-confirmed${p.l.sourceName ? ` · ${esc(p.l.sourceName)}` : ""}</div>
          ${p.l.sourceUrl ? `<a class="heatPopupSource" href="${esc(p.l.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a>` : ""}
        </div>`, { maxWidth: 300 });
        marker.on("click", () => onSelectRef.current(p.l.id));
        marker.addTo(layer);
      }
      if (pins.length) {
        const bounds = L.latLngBounds(pins.map(p => [p.lat, p.lng] as [number, number]));
        map.fitBounds(bounds.pad(0.08), { maxZoom: 13 });
      }
      setTimeout(() => map.invalidateSize(), 50);
    };
    void draw();
    const host = hostRef.current;
    const retry = () => { void draw(); };
    host?.addEventListener("roost:search-map-ready", retry);
    return () => { cancelled = true; host?.removeEventListener("roost:search-map-ready", retry); };
  }, [pins, edges, anchorName]);

  return (
    <div className="searchMapBox">
      <div ref={hostRef} className="searchMap" role="application"
        aria-label="Map of listings with colour-coded true-cost price pins, green cheapest to maroon priciest. Click a pin for details." />
      <div className="priceLegend" aria-label="Pin colour legend, cheapest to priciest">
        <span>Cheaper</span>
        {PRICE_PIN_COLOURS.map(c => <i key={c} style={{ background: c }} />)}
        <span>Pricier</span>
        <span className="muted">true cost/week, relative to results · pins suburb-approximate{pins.length >= MAX_PINS ? ` · first ${MAX_PINS} shown` : ""}</span>
      </div>
    </div>
  );
}
