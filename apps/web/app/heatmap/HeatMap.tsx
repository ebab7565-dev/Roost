"use client";
import { useEffect, useRef } from "react";
import type { HeatPin } from "../../lib/heatmap";
import "leaflet/dist/leaflet.css";

/**
 * Real interactive map (Leaflet + OpenStreetMap tiles, no API key).
 * Leaflet is loaded in the browser only — it touches `window` on import,
 * so it must never run during SSR. Pins are circle markers coloured by
 * rent quintile; exact-address pins are ringed, suburb pins are
 * approximate and labelled as such in the popup.
 */
export interface HeatMapProps {
  pins: HeatPin[];
  /** Rent-quintile bin edges for the active city/date. */
  edges: number[];
  binColours: string[];
  /** Changes when the view should re-fit (city/date switch). */
  fitKey: string;
  /** Optional focus target (suburb table / pin list selection). */
  focus: { lat: number; lng: number; zoom: number; key: string } | null;
  selectedId: string | null;
  onSelect: (pin: HeatPin) => void;
}

const esc = (s: string) => s.replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function popupHtml(p: HeatPin): string {
  const where = p.pinKind === "exact"
    ? `Exact address as listed: ${esc(p.listedAddress ?? "")}`
    : p.listedAddress
      ? `Listed as ${esc(p.listedAddress)}; pin is approximate (suburb centre)`
      : `Approximate centre of ${esc(p.suburb)}, not an exact address`;
  return `<div class="heatPopup">
    <strong>${esc(p.title)}</strong>
    <div><strong>$${p.rentPerWeek}/week</strong> · ${esc(p.type.replaceAll("_", " "))} · ${esc(p.suburb)}, ${esc(p.city)}</div>
    <div>${where}</div>
    <div class="muted">Research listing · ${esc(p.sourceName)} · checked ${esc(p.checkedDate)}</div>
    <a class="heatPopupSource" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a>
  </div>`;
}

export default function HeatMap({ pins, edges, binColours, fitKey, focus, selectedId, onSelect }: HeatMapProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  // Leaflet types are loaded dynamically with the library itself.
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, import("leaflet").CircleMarker>());
  const lastFitRef = useRef<string>("");
  const lastFocusRef = useRef<string>("");
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);

  // Create the map once, in the browser only.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !hostRef.current || mapRef.current) return;
      const map = L.map(hostRef.current, {
        scrollWheelZoom: true,
        touchZoom: true,
        zoomControl: true,
        attributionControl: true,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      // Trigger the pins effect now the map exists.
      lastFitRef.current = "";
      hostRef.current.dispatchEvent(new Event("roost:map-ready"));
    })();
    return () => { cancelled = true; };
  }, []);

  // Draw pins; re-fit only when city/date (fitKey) changes.
  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const L = (await import("leaflet")).default;
      const map = mapRef.current, layer = layerRef.current;
      if (cancelled || !map || !layer) return;
      layer.clearLayers();
      markersRef.current.clear();
      const colourFor = (rent: number) =>
        binColours[edges.filter(e => rent > e).length]!;
      for (const p of pins) {
        const exact = p.pinKind === "exact";
        const marker = L.circleMarker([p.lat, p.lng], {
          radius: exact ? 7 : 5.5,
          color: exact ? "#341114" : "#fffaf1",
          weight: exact ? 2 : 1,
          fillColor: colourFor(p.rentPerWeek),
          fillOpacity: 0.88,
        });
        marker.bindPopup(popupHtml(p), { maxWidth: 300 });
        marker.on("click", () => onSelectRef.current(p));
        marker.addTo(layer);
        markersRef.current.set(p.id, marker);
      }
      if (pins.length && lastFitRef.current !== fitKey) {
        lastFitRef.current = fitKey;
        const bounds = L.latLngBounds(pins.map(p => [p.lat, p.lng] as [number, number]));
        map.fitBounds(bounds.pad(0.08));
      }
    };
    draw();
    const host = hostRef.current;
    const retry = () => { void draw(); };
    host?.addEventListener("roost:map-ready", retry);
    return () => { cancelled = true; host?.removeEventListener("roost:map-ready", retry); };
  }, [pins, edges, binColours, fitKey]);

  // Highlight + pan to the selected pin without re-fitting the whole city.
  useEffect(() => {
    if (!selectedId) return;
    const marker = markersRef.current.get(selectedId);
    const map = mapRef.current;
    if (!marker || !map) return;
    marker.setStyle({ color: "#341114", weight: 3 });
    return () => { marker.setStyle({ weight: 1 }); };
  }, [selectedId, pins]);

  // Focus a suburb / pin chosen from the table or list.
  useEffect(() => {
    if (!focus || lastFocusRef.current === focus.key) return;
    lastFocusRef.current = focus.key;
    mapRef.current?.flyTo([focus.lat, focus.lng], focus.zoom, { duration: 0.6 });
  }, [focus]);

  return (
    <div ref={hostRef} className="heatMap" role="application"
      aria-label="Interactive map of research listings, coloured by rent. Drag to pan, scroll or pinch to zoom, click a pin for its summary and source." />
  );
}
