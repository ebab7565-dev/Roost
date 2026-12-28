/**
 * PT commute estimates, GTFS-ready.
 *
 * Phase 1 hardening: a GTFS-shaped interface (stops / routes / trips /
 * stop_times / frequencies) plus a clearly labelled FIXTURE timetable for the
 * Monash Clayton corridors. The fixture is hand-built from the discovery
 * report's route list and planning times — it is NOT PTV data and must never
 * be presented as such. When Eb approves the PTV GTFS download (CC BY 4.0,
 * attribution required), the same types/model load the real feed and
 * `basis` flips to "ptv_gtfs".
 *
 * Model: total = walk (capped) + wait (headway / 2, capped) + ride
 * (stop_times difference). Every estimate carries its basis and label so the
 * UI can say "estimate" honestly.
 */

export interface GtfsStop { stop_id: string; stop_name: string; stop_lat: number; stop_lon: number; }
export interface GtfsRoute { route_id: string; route_short_name: string; route_type: number; }
export interface GtfsTrip { trip_id: string; route_id: string; service_id: string; direction_id?: number; }
export interface GtfsStopTime {
  trip_id: string; stop_id: string; stop_sequence: number;
  arrival_time: string; departure_time: string; // GTFS "HH:MM:SS" (may exceed 24h)
}
export interface GtfsFrequency { trip_id: string; start_time: string; end_time: string; headway_secs: number; }
export interface GtfsDataset {
  stops: GtfsStop[]; routes: GtfsRoute[]; trips: GtfsTrip[];
  stopTimes: GtfsStopTime[]; frequencies: GtfsFrequency[];
  feedVersion: string;
  /** "fixture" = hand-built planning data, never real timetable data. */
  source: "fixture" | "ptv_gtfs";
}

export const PTV_ATTRIBUTION =
  "Public transport timetable data: Public Transport Victoria (PTV) GTFS Schedule, " +
  "licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).";
export const PT_ROUGH_LABEL =
  "PT time is a rough estimate from suburb-to-campus distance (walk + wait + ride), not live PTV data.";
export const PT_ESTIMATE_LABEL =
  "PT time is an estimate from a fixture timetable (walk + wait + ride), not live PTV data.";

/** Walk component is capped: beyond ~1.7 km we flag low confidence instead of
 *  pretending a 40-minute walk is the plan. */
export const WALK_CAP_MINUTES = 20;
export const WAIT_CAP_MINUTES = 15;
const WALK_KMH = 5;

export interface CommuteEstimate {
  minutes: number; mode: string; nearestStop?: string;
  basis: "estimate_fixture_timetable" | "estimate_stop_distance_frequency" | "estimate_rough_distance" | "ptv_gtfs";
  attribution: string; label: string;
  walkMinutes: number; waitMinutes: number; rideMinutes: number;
  distanceKm?: number; routeShortName?: string; headwaySecs?: number;
  walkCapped?: boolean; confidence: "fixture" | "rough" | "gtfs";
}

export function gtfsTimeToMinutes(t: string): number {
  const [h = 0, m = 0, s = 0] = t.split(":").map(Number);
  return h * 60 + m + s / 60;
}
function minutesToGtfsTime(mins: number): string {
  const h = Math.floor(mins / 60), m = Math.floor(mins % 60), s = Math.round((mins % 1) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371, rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestStop(
  lat: number, lng: number, dataset: GtfsDataset,
): { stop: GtfsStop; distanceKm: number } | undefined {
  let best: { stop: GtfsStop; distanceKm: number } | undefined;
  for (const stop of dataset.stops) {
    const distanceKm = haversineKm({ lat, lng }, { lat: stop.stop_lat, lng: stop.stop_lon });
    if (!best || distanceKm < best.distanceKm) best = { stop, distanceKm };
  }
  return best;
}

/** Ride minutes between two stops on one trip, from stop_times. */
export function rideMinutesBetween(
  dataset: GtfsDataset, tripId: string, fromStopId: string, toStopId: string,
): number | undefined {
  const times = dataset.stopTimes.filter(t => t.trip_id === tripId)
    .sort((a, b) => a.stop_sequence - b.stop_sequence);
  const from = times.find(t => t.stop_id === fromStopId);
  const to = times.find(t => t.stop_id === toStopId);
  if (!from || !to || to.stop_sequence <= from.stop_sequence) return undefined;
  return gtfsTimeToMinutes(to.arrival_time) - gtfsTimeToMinutes(from.departure_time);
}

/** Structural checks a real GTFS import must pass before it can be trusted. */
export function validateGtfsDataset(d: GtfsDataset): string[] {
  const errors: string[] = [];
  const stopIds = new Set(d.stops.map(s => s.stop_id));
  const routeIds = new Set(d.routes.map(r => r.route_id));
  const tripIds = new Set(d.trips.map(t => t.trip_id));
  if (!d.stops.length || !d.routes.length || !d.trips.length || !d.stopTimes.length)
    errors.push("gtfs_dataset_empty");
  if (stopIds.size !== d.stops.length) errors.push("gtfs_duplicate_stop_ids");
  for (const t of d.trips) if (!routeIds.has(t.route_id)) errors.push(`gtfs_trip_unknown_route:${t.trip_id}`);
  for (const st of d.stopTimes) {
    if (!tripIds.has(st.trip_id)) errors.push(`gtfs_stop_time_unknown_trip:${st.trip_id}`);
    if (!stopIds.has(st.stop_id)) errors.push(`gtfs_stop_time_unknown_stop:${st.stop_id}`);
  }
  for (const f of d.frequencies) {
    if (!tripIds.has(f.trip_id)) errors.push(`gtfs_frequency_unknown_trip:${f.trip_id}`);
    if (!(f.headway_secs > 0)) errors.push(`gtfs_frequency_bad_headway:${f.trip_id}`);
  }
  return [...new Set(errors)];
}

/**
 * Walk + wait + ride model.
 * wait = headway/2 (expected wait for a frequent service), capped.
 * walk = distance at 5 km/h, capped at WALK_CAP_MINUTES (flagged).
 */
export function estimateFromStop(input: {
  walkDistanceKm: number; headwaySecs?: number; rideMinutes: number;
  mode: string; nearestStop?: string; distanceKm?: number; routeShortName?: string;
  basis?: CommuteEstimate["basis"];
}): CommuteEstimate {
  const rawWalk = (Math.max(0, input.walkDistanceKm) / WALK_KMH) * 60;
  const walkMinutes = Math.min(rawWalk, WALK_CAP_MINUTES);
  const waitMinutes = input.headwaySecs && input.headwaySecs > 0
    ? Math.min(input.headwaySecs / 120, WAIT_CAP_MINUTES) // headway/2, in minutes
    : WAIT_CAP_MINUTES;
  const rideMinutes = Math.max(0, input.rideMinutes);
  const basis = input.basis ?? "estimate_fixture_timetable";
  return {
    minutes: Math.round(walkMinutes + waitMinutes + rideMinutes),
    mode: input.mode, nearestStop: input.nearestStop, basis,
    attribution: PTV_ATTRIBUTION,
    label: basis === "ptv_gtfs" ? "PT time from PTV GTFS timetable."
      : basis === "estimate_rough_distance" ? PT_ROUGH_LABEL : PT_ESTIMATE_LABEL,
    walkMinutes: Math.round(walkMinutes * 10) / 10,
    waitMinutes: Math.round(waitMinutes * 10) / 10,
    rideMinutes,
    distanceKm: input.distanceKm, routeShortName: input.routeShortName,
    headwaySecs: input.headwaySecs,
    walkCapped: rawWalk > WALK_CAP_MINUTES,
    confidence: basis === "ptv_gtfs" ? "gtfs" : basis === "estimate_fixture_timetable" ? "fixture" : "rough",
  };
}

/** Back-compat rough estimate from distance + frequency (no timetable). */
export function estimateCommute(distanceKm: number, servicesPerHour = 4): CommuteEstimate {
  const headwaySecs = servicesPerHour > 0 ? 3600 / servicesPerHour : undefined;
  return estimateFromStop({
    walkDistanceKm: 0.67, // ~8 min typical walk to stop
    headwaySecs, rideMinutes: Math.max(0, distanceKm) * 4,
    mode: "public transport (est.)", distanceKm,
    basis: "estimate_stop_distance_frequency",
  });
}

// ---------------------------------------------------------------------------
// Fixture timetable: Monash Clayton corridors.
// Hand-built planning fixture from the discovery report (routes 601/630/631/
// 703/733/737/742/800/900 + Pakenham/Cranbourne/Glen Waverley trains).
// Coordinates are approximate suburb/stop locations for distance sanity only.
// This is NOT PTV data. Replace wholesale with the real GTFS feed.
// ---------------------------------------------------------------------------
interface Corridor {
  suburb: string; stopId: string; stopName: string; lat: number; lng: number;
  routeShortName: string; routeType: number; mode: string;
  walkKm: number; rideMinutes: number; headwaySecs: number; distanceKm: number;
}
export const CAMPUS_STOP: GtfsStop = {
  stop_id: "fixture-monash-clayton-loop", stop_name: "Monash University Clayton (bus loop) [fixture]",
  stop_lat: -37.9105, stop_lon: 145.1347,
};
const CORRIDORS: Corridor[] = [
  { suburb: "Clayton", stopId: "fixture-clayton", stopName: "Clayton (Wellington Rd) [fixture]", lat: -37.915, lng: 145.121,
    routeShortName: "601", routeType: 3, mode: "601 bus (est.)", walkKm: 0.4, rideMinutes: 5, headwaySecs: 240, distanceKm: 2.1 },
  { suburb: "Notting Hill", stopId: "fixture-notting-hill", stopName: "Notting Hill [fixture]", lat: -37.898, lng: 145.128,
    routeShortName: "703", routeType: 3, mode: "703 bus (est.)", walkKm: 0.4, rideMinutes: 4, headwaySecs: 900, distanceKm: 2.8 },
  { suburb: "Huntingdale", stopId: "fixture-huntingdale-station", stopName: "Huntingdale Station [fixture]", lat: -37.906, lng: 145.102,
    routeShortName: "601", routeType: 3, mode: "Train + 601 bus (est.)", walkKm: 0.5, rideMinutes: 10, headwaySecs: 240, distanceKm: 3.4 },
  { suburb: "Mulgrave", stopId: "fixture-waverley-gardens", stopName: "Waverley Gardens [fixture]", lat: -37.926, lng: 145.165,
    routeShortName: "631", routeType: 3, mode: "631 bus (est.)", walkKm: 0.5, rideMinutes: 8, headwaySecs: 900, distanceKm: 3.8 },
  { suburb: "Mount Waverley", stopId: "fixture-mount-waverley", stopName: "Mount Waverley [fixture]", lat: -37.877, lng: 145.122,
    routeShortName: "733", routeType: 3, mode: "733 bus (est.)", walkKm: 0.5, rideMinutes: 9, headwaySecs: 900, distanceKm: 4.4 },
  { suburb: "Clayton South", stopId: "fixture-clayton-south", stopName: "Clayton South [fixture]", lat: -37.935, lng: 145.115,
    routeShortName: "631", routeType: 3, mode: "631 bus (est.)", walkKm: 0.5, rideMinutes: 10, headwaySecs: 900, distanceKm: 4.6 },
  { suburb: "Oakleigh", stopId: "fixture-oakleigh-station", stopName: "Oakleigh Station [fixture]", lat: -37.899, lng: 145.088,
    routeShortName: "900", routeType: 3, mode: "900 bus (est.)", walkKm: 0.5, rideMinutes: 11, headwaySecs: 900, distanceKm: 5.2 },
  { suburb: "Springvale", stopId: "fixture-springvale-station", stopName: "Springvale Station [fixture]", lat: -37.95, lng: 145.153,
    routeShortName: "Pakenham/Cranbourne", routeType: 2, mode: "Train + bus (est.)", walkKm: 0.5, rideMinutes: 15, headwaySecs: 600, distanceKm: 5.6 },
  { suburb: "Glen Waverley", stopId: "fixture-glen-waverley-station", stopName: "Glen Waverley Station [fixture]", lat: -37.879, lng: 145.163,
    routeShortName: "737", routeType: 3, mode: "737 bus (est.)", walkKm: 0.5, rideMinutes: 14, headwaySecs: 900, distanceKm: 6.0 },
  { suburb: "Carnegie", stopId: "fixture-carnegie-station", stopName: "Carnegie Station [fixture]", lat: -37.886, lng: 145.058,
    routeShortName: "900", routeType: 3, mode: "900 bus (est.)", walkKm: 0.5, rideMinutes: 18, headwaySecs: 900, distanceKm: 8.0 },
  { suburb: "Chadstone", stopId: "fixture-chadstone", stopName: "Chadstone [fixture]", lat: -37.886, lng: 145.083,
    routeShortName: "900", routeType: 3, mode: "900 bus (est.)", walkKm: 0.5, rideMinutes: 15, headwaySecs: 900, distanceKm: 6.8 },
  { suburb: "Oakleigh East", stopId: "fixture-oakleigh-east", stopName: "Oakleigh East [fixture]", lat: -37.908, lng: 145.108,
    routeShortName: "733", routeType: 3, mode: "733 bus (est.)", walkKm: 0.5, rideMinutes: 10, headwaySecs: 900, distanceKm: 4.2 },
  { suburb: "Springvale South", stopId: "fixture-springvale-south", stopName: "Springvale South [fixture]", lat: -37.975, lng: 145.145,
    routeShortName: "813", routeType: 3, mode: "Bus (est.)", walkKm: 0.5, rideMinutes: 20, headwaySecs: 1800, distanceKm: 7.5 },
  { suburb: "Caulfield North", stopId: "fixture-caulfield-north", stopName: "Caulfield North [fixture]", lat: -37.872, lng: 145.023,
    routeShortName: "900", routeType: 3, mode: "900 bus (est.)", walkKm: 0.5, rideMinutes: 24, headwaySecs: 900, distanceKm: 11.0 },
];

function buildFixtureDataset(): GtfsDataset {
  const stops: GtfsStop[] = [CAMPUS_STOP];
  const routes: GtfsRoute[] = [];
  const trips: GtfsTrip[] = [];
  const stopTimes: GtfsStopTime[] = [];
  const frequencies: GtfsFrequency[] = [];
  const seenRoutes = new Set<string>();
  for (const c of CORRIDORS) {
    stops.push({ stop_id: c.stopId, stop_name: c.stopName, stop_lat: c.lat, stop_lon: c.lng });
    const routeId = `fixture-route-${c.routeShortName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    if (!seenRoutes.has(routeId)) {
      seenRoutes.add(routeId);
      routes.push({ route_id: routeId, route_short_name: c.routeShortName, route_type: c.routeType });
    }
    const tripId = `fixture-trip-${c.stopId}`;
    trips.push({ trip_id: tripId, route_id: routeId, service_id: "fixture-weekday", direction_id: 0 });
    const depart = 8 * 60; // 08:00 fixture departure
    stopTimes.push(
      { trip_id: tripId, stop_id: c.stopId, stop_sequence: 1,
        arrival_time: minutesToGtfsTime(depart), departure_time: minutesToGtfsTime(depart) },
      { trip_id: tripId, stop_id: CAMPUS_STOP.stop_id, stop_sequence: 2,
        arrival_time: minutesToGtfsTime(depart + c.rideMinutes),
        departure_time: minutesToGtfsTime(depart + c.rideMinutes) },
    );
    frequencies.push({ trip_id: tripId, start_time: "07:00:00", end_time: "19:00:00", headway_secs: c.headwaySecs });
  }
  return {
    stops, routes, trips, stopTimes, frequencies,
    feedVersion: "fixture-clayton-corridors-2026-12-27-not-ptv-data",
    source: "fixture",
  };
}
export const FIXTURE_GTFS: GtfsDataset = buildFixtureDataset();
export const FIXTURE_SUBURBS: string[] = CORRIDORS.map(c => c.suburb);

/**
 * Estimate PT time from a suburb to Monash Clayton using the fixture
 * timetable. Unknown suburbs fall back to the rough distance/frequency model
 * with lower confidence — never a silently precise number.
 */
export function estimateForSuburb(suburb: string, campusSlug = "monash-clayton"): CommuteEstimate {
  const key = suburb.toLowerCase().trim();
  const corridor = campusSlug === "monash-clayton"
    ? CORRIDORS.find(c => c.suburb.toLowerCase() === key)
    : undefined;
  if (!corridor) return roughEstimateForSuburb(suburb, campusSlug);
  const tripId = `fixture-trip-${corridor.stopId}`;
  const ride = rideMinutesBetween(FIXTURE_GTFS, tripId, corridor.stopId, CAMPUS_STOP.stop_id)
    ?? corridor.rideMinutes;
  const freq = FIXTURE_GTFS.frequencies.find(f => f.trip_id === tripId);
  const stop = FIXTURE_GTFS.stops.find(s => s.stop_id === corridor.stopId);
  return estimateFromStop({
    walkDistanceKm: corridor.walkKm,
    headwaySecs: freq?.headway_secs ?? corridor.headwaySecs,
    rideMinutes: ride,
    mode: corridor.mode,
    nearestStop: stop?.stop_name,
    distanceKm: corridor.distanceKm,
    routeShortName: corridor.routeShortName,
    basis: "estimate_fixture_timetable",
  });
}

// ---------------------------------------------------------------------------
// Multi-campus rough estimates. Campus + suburb centroid coordinates
// (approximate, for distance only). Model: walk 5 min to stop + wait by
// campus service frequency + ride at ~2.6 min/km, or walk-only under
// 0.9 km. Labelled rough everywhere; Clayton fixture corridors above stay
// the more precise path for that campus. Replace with PTV GTFS when approved.
// ---------------------------------------------------------------------------
export const CAMPUS_COORDS: Record<string, { lat: number; lng: number; name: string }> = {
  "monash-clayton": { lat: -37.9105, lng: 145.1347, name: "Monash Clayton" },
  "monash-caulfield": { lat: -37.8769, lng: 145.0453, name: "Monash Caulfield" },
  "unimelb-parkville": { lat: -37.7964, lng: 144.9612, name: "UniMelb Parkville" },
  "rmit-city": { lat: -37.8079, lng: 144.9633, name: "RMIT City" },
  "deakin-burwood": { lat: -37.8473, lng: 145.1146, name: "Deakin Burwood" },
  "latrobe-bundoora": { lat: -37.7215, lng: 145.0475, name: "La Trobe Bundoora" },
  "swinburne-hawthorn": { lat: -37.8222, lng: 145.0382, name: "Swinburne Hawthorn" },
  // Sydney / Brisbane / Perth / Adelaide anchors (2026-12-28 expansion).
  // Approximate anchor centroids for rough distance/PT estimates only.
  "usyd-camperdown": { lat: -33.888, lng: 151.187, name: "University of Sydney, Camperdown" },
  "uts-city": { lat: -33.883, lng: 151.201, name: "UTS City" },
  "unsw-kensington": { lat: -33.917, lng: 151.231, name: "UNSW Kensington" },
  "macquarie-university": { lat: -33.775, lng: 151.113, name: "Macquarie University" },
  "sydney-cbd": { lat: -33.868, lng: 151.209, name: "Sydney CBD" },
  "rpa-hospital": { lat: -33.889, lng: 151.183, name: "Royal Prince Alfred Hospital" },
  "prince-of-wales-hospital": { lat: -33.918, lng: 151.242, name: "Prince of Wales Hospital" },
  "uq-st-lucia": { lat: -27.497, lng: 153.013, name: "UQ St Lucia" },
  "qut-gardens-point": { lat: -27.477, lng: 153.028, name: "QUT Gardens Point" },
  "griffith-nathan": { lat: -27.552, lng: 153.052, name: "Griffith Nathan" },
  "brisbane-cbd": { lat: -27.470, lng: 153.026, name: "Brisbane CBD" },
  "royal-brisbane-hospital": { lat: -27.448, lng: 153.029, name: "Royal Brisbane and Women's Hospital" },
  "pa-hospital": { lat: -27.498, lng: 153.034, name: "Princess Alexandra Hospital" },
  "uwa-crawley": { lat: -31.981, lng: 115.819, name: "UWA Crawley" },
  "curtin-bentley": { lat: -32.006, lng: 115.895, name: "Curtin Bentley" },
  "ecu-joondalup": { lat: -31.745, lng: 115.770, name: "ECU Joondalup" },
  "murdoch-university": { lat: -32.066, lng: 115.835, name: "Murdoch University" },
  "perth-cbd": { lat: -31.953, lng: 115.858, name: "Perth CBD" },
  "royal-perth-hospital": { lat: -31.955, lng: 115.873, name: "Royal Perth Hospital" },
  "fiona-stanley-hospital": { lat: -32.072, lng: 115.844, name: "Fiona Stanley Hospital" },
  "adelaide-university-city": { lat: -34.921, lng: 138.604, name: "Adelaide University, City" },
  "flinders-bedford-park": { lat: -35.026, lng: 138.569, name: "Flinders Bedford Park" },
  "adelaide-cbd": { lat: -34.928, lng: 138.600, name: "Adelaide CBD" },
  "royal-adelaide-hospital": { lat: -34.920, lng: 138.587, name: "Royal Adelaide Hospital" },
  "flinders-medical-centre": { lat: -35.023, lng: 138.568, name: "Flinders Medical Centre" },
};
/** Approximate suburb centroids for every suburb in the staging catalogue
 *  plus fixture-corridor suburbs. Distance sanity only, not addresses. */
export const SUBURB_COORDS: Record<string, { lat: number; lng: number }> = {
  "ashwood": { lat: -37.867, lng: 145.099 }, "box hill": { lat: -37.819, lng: 145.125 },
  "box hill south": { lat: -37.835, lng: 145.118 }, "brunswick": { lat: -37.767, lng: 144.960 },
  "bundoora": { lat: -37.703, lng: 145.062 }, "burwood": { lat: -37.850, lng: 145.108 },
  "burwood east": { lat: -37.855, lng: 145.140 }, "camberwell": { lat: -37.826, lng: 145.058 },
  "carlton": { lat: -37.800, lng: 144.967 }, "carnegie": { lat: -37.886, lng: 145.058 },
  "caulfield east": { lat: -37.878, lng: 145.052 }, "caulfield north": { lat: -37.872, lng: 145.023 },
  "caulfield south": { lat: -37.895, lng: 145.025 }, "chadstone": { lat: -37.886, lng: 145.083 },
  "clayton": { lat: -37.915, lng: 145.121 }, "clayton south": { lat: -37.935, lng: 145.115 },
  "elsternwick": { lat: -37.883, lng: 145.003 }, "glen waverley": { lat: -37.879, lng: 145.163 },
  "greensborough": { lat: -37.703, lng: 145.103 }, "hawthorn": { lat: -37.822, lng: 145.035 },
  "hawthorn east": { lat: -37.830, lng: 145.055 }, "huntingdale": { lat: -37.906, lng: 145.102 },
  "kensington": { lat: -37.794, lng: 144.927 }, "kew east": { lat: -37.795, lng: 145.055 },
  "kingsbury": { lat: -37.725, lng: 145.075 }, "lalor": { lat: -37.665, lng: 145.012 },
  "malvern east": { lat: -37.875, lng: 145.065 }, "melbourne cbd": { lat: -37.814, lng: 144.963 },
  "mount waverley": { lat: -37.877, lng: 145.122 }, "mulgrave": { lat: -37.926, lng: 145.165 },
  "north melbourne": { lat: -37.803, lng: 144.943 }, "northcote": { lat: -37.770, lng: 145.000 },
  "notting hill": { lat: -37.898, lng: 145.128 }, "oakleigh": { lat: -37.899, lng: 145.088 },
  "oakleigh east": { lat: -37.908, lng: 145.108 }, "parkville": { lat: -37.784, lng: 144.951 },
  "prahran": { lat: -37.850, lng: 144.993 }, "preston": { lat: -37.740, lng: 145.010 },
  "reservoir": { lat: -37.718, lng: 145.000 }, "richmond": { lat: -37.818, lng: 145.000 },
  "springvale": { lat: -37.950, lng: 145.153 }, "springvale south": { lat: -37.975, lng: 145.145 },
  "st kilda east": { lat: -37.862, lng: 144.995 }, "thornbury": { lat: -37.755, lng: 145.005 },
  "west melbourne": { lat: -37.807, lng: 144.935 },
  "bentleigh": { lat: -37.918, lng: 145.038 }, "bentleigh east": { lat: -37.912, lng: 145.065 },
  "box hill north": { lat: -37.808, lng: 145.125 }, "brunswick east": { lat: -37.770, lng: 144.978 },
  "brunswick west": { lat: -37.764, lng: 144.924 }, "coburg": { lat: -37.742, lng: 144.966 },
  "collingwood": { lat: -37.800, lng: 144.986 }, "footscray": { lat: -37.801, lng: 144.900 },
  "glen huntly": { lat: -37.894, lng: 145.040 }, "mitcham": { lat: -37.817, lng: 145.189 },
  "noble park": { lat: -37.972, lng: 145.180 }, "ormond": { lat: -37.903, lng: 145.040 },
  "south yarra": { lat: -37.839, lng: 144.992 }, "southbank": { lat: -37.825, lng: 144.966 },
};

/** City-qualified suburb centroids for the expansion cities. Suburb names
 *  repeat across cities (Kensington in Melbourne and Sydney), so these are
 *  keyed "city:suburb" and win over the Melbourne-only table above. */
export const ANCHOR_CITY: Record<string, string> = {
  "usyd-camperdown": "sydney", "uts-city": "sydney", "unsw-kensington": "sydney",
  "macquarie-university": "sydney", "sydney-cbd": "sydney", "rpa-hospital": "sydney",
  "prince-of-wales-hospital": "sydney",
  "uq-st-lucia": "brisbane", "qut-gardens-point": "brisbane", "griffith-nathan": "brisbane",
  "brisbane-cbd": "brisbane", "royal-brisbane-hospital": "brisbane", "pa-hospital": "brisbane",
  "uwa-crawley": "perth", "curtin-bentley": "perth", "ecu-joondalup": "perth",
  "murdoch-university": "perth", "perth-cbd": "perth", "royal-perth-hospital": "perth",
  "fiona-stanley-hospital": "perth",
  "adelaide-university-city": "adelaide", "flinders-bedford-park": "adelaide",
  "adelaide-cbd": "adelaide", "royal-adelaide-hospital": "adelaide",
  "flinders-medical-centre": "adelaide",
};
export const CITY_SUBURB_COORDS: Record<string, { lat: number; lng: number }> = {
  "sydney:newtown": { lat: -33.898, lng: 151.179 }, "sydney:glebe": { lat: -33.880, lng: 151.186 },
  "sydney:randwick": { lat: -33.914, lng: 151.241 }, "sydney:kensington": { lat: -33.911, lng: 151.224 },
  "sydney:macquarie park": { lat: -33.783, lng: 151.125 }, "sydney:north ryde": { lat: -33.795, lng: 151.130 },
  "sydney:redfern": { lat: -33.892, lng: 151.205 }, "sydney:ultimo": { lat: -33.880, lng: 151.198 },
  "sydney:chippendale": { lat: -33.886, lng: 151.200 },
  "brisbane:st lucia": { lat: -27.500, lng: 153.008 }, "brisbane:west end": { lat: -27.481, lng: 153.007 },
  "brisbane:mount gravatt east": { lat: -27.540, lng: 153.083 },
  "brisbane:upper mount gravatt": { lat: -27.560, lng: 153.082 },
  "brisbane:herston": { lat: -27.450, lng: 153.025 },
  "brisbane:south brisbane": { lat: -27.481, lng: 153.019 },
  "brisbane:brisbane city": { lat: -27.470, lng: 153.026 },
  "brisbane:woolloongabba": { lat: -27.494, lng: 153.035 },
  "perth:victoria park": { lat: -31.968, lng: 115.891 },
  "perth:east victoria park": { lat: -31.980, lng: 115.900 },
  "perth:perth": { lat: -31.953, lng: 115.858 }, "perth:bentley": { lat: -32.005, lng: 115.898 },
  "perth:murdoch": { lat: -32.066, lng: 115.838 }, "perth:joondalup": { lat: -31.745, lng: 115.768 },
  "adelaide:adelaide": { lat: -34.928, lng: 138.600 },
  "adelaide:bedford park": { lat: -35.023, lng: 138.566 },
  "adelaide:norwood": { lat: -34.921, lng: 138.631 }, "adelaide:stepney": { lat: -34.913, lng: 138.622 },
  "adelaide:kensington gardens": { lat: -34.923, lng: 138.647 },
};
const CAMPUS_PT: Record<string, { mode: string; waitMinutes: number }> = {
  "monash-clayton": { mode: "Bus (rough est.)", waitMinutes: 7 },
  "monash-caulfield": { mode: "Train/tram (rough est.)", waitMinutes: 4 },
  "unimelb-parkville": { mode: "Tram (rough est.)", waitMinutes: 4 },
  "rmit-city": { mode: "Tram/train (rough est.)", waitMinutes: 4 },
  "deakin-burwood": { mode: "Tram/bus (rough est.)", waitMinutes: 6 },
  "latrobe-bundoora": { mode: "Tram/bus (rough est.)", waitMinutes: 6 },
  "swinburne-hawthorn": { mode: "Train/tram (rough est.)", waitMinutes: 4 },
  "usyd-camperdown": { mode: "Bus/light rail (rough est.)", waitMinutes: 5 },
  "uts-city": { mode: "Light rail/train (rough est.)", waitMinutes: 4 },
  "unsw-kensington": { mode: "Light rail (rough est.)", waitMinutes: 5 },
  "macquarie-university": { mode: "Metro (rough est.)", waitMinutes: 4 },
  "sydney-cbd": { mode: "Train/light rail (rough est.)", waitMinutes: 4 },
  "rpa-hospital": { mode: "Bus/light rail (rough est.)", waitMinutes: 5 },
  "prince-of-wales-hospital": { mode: "Light rail (rough est.)", waitMinutes: 5 },
  "uq-st-lucia": { mode: "Bus/ferry (rough est.)", waitMinutes: 6 },
  "qut-gardens-point": { mode: "Bus/ferry (rough est.)", waitMinutes: 5 },
  "griffith-nathan": { mode: "Busway/bus (rough est.)", waitMinutes: 7 },
  "brisbane-cbd": { mode: "Bus/train (rough est.)", waitMinutes: 5 },
  "royal-brisbane-hospital": { mode: "Busway (rough est.)", waitMinutes: 5 },
  "pa-hospital": { mode: "Busway (rough est.)", waitMinutes: 5 },
  "uwa-crawley": { mode: "Bus (rough est.)", waitMinutes: 6 },
  "curtin-bentley": { mode: "Bus (rough est.)", waitMinutes: 7 },
  "ecu-joondalup": { mode: "Train/bus (rough est.)", waitMinutes: 6 },
  "murdoch-university": { mode: "Train/bus (rough est.)", waitMinutes: 6 },
  "perth-cbd": { mode: "Train/bus (rough est.)", waitMinutes: 5 },
  "royal-perth-hospital": { mode: "Bus (rough est.)", waitMinutes: 5 },
  "fiona-stanley-hospital": { mode: "Train/bus (rough est.)", waitMinutes: 6 },
  "adelaide-university-city": { mode: "Tram/bus (rough est.)", waitMinutes: 5 },
  "flinders-bedford-park": { mode: "Train/bus (rough est.)", waitMinutes: 7 },
  "adelaide-cbd": { mode: "Tram/bus (rough est.)", waitMinutes: 5 },
  "royal-adelaide-hospital": { mode: "Tram (rough est.)", waitMinutes: 5 },
  "flinders-medical-centre": { mode: "Train/bus (rough est.)", waitMinutes: 7 },
};
export function roughEstimateForSuburb(suburb: string, campusSlug = "monash-clayton"): CommuteEstimate {
  const campus = CAMPUS_COORDS[campusSlug] ?? CAMPUS_COORDS["monash-clayton"]!;
  const pt = CAMPUS_PT[campusSlug] ?? CAMPUS_PT["monash-clayton"]!;
  const city = ANCHOR_CITY[campusSlug];
  const coord = (city ? CITY_SUBURB_COORDS[`${city}:${suburb.toLowerCase().trim()}`] : undefined)
    ?? SUBURB_COORDS[suburb.toLowerCase().trim()];
  if (!coord) {
    // Unknown suburb: honest low-confidence placeholder, never precise.
    const rough = estimateCommute(10, 2);
    return { ...rough, mode: "PT (rough est.)", basis: "estimate_rough_distance",
      label: PT_ROUGH_LABEL, confidence: "rough", nearestStop: undefined };
  }
  const distanceKm = Math.round(haversineKm(coord, campus) * 10) / 10;
  if (distanceKm <= 0.9) {
    const walk = Math.max(3, Math.round((distanceKm / WALK_KMH) * 60));
    return { minutes: walk, mode: "Walk (rough est.)", basis: "estimate_rough_distance",
      attribution: PTV_ATTRIBUTION, label: PT_ROUGH_LABEL, walkMinutes: walk,
      waitMinutes: 0, rideMinutes: 0, distanceKm, confidence: "rough" };
  }
  const walkMinutes = 5, waitMinutes = pt.waitMinutes;
  const rideMinutes = Math.round(distanceKm * 2.6 + 2);
  return { minutes: walkMinutes + waitMinutes + rideMinutes, mode: pt.mode,
    basis: "estimate_rough_distance", attribution: PTV_ATTRIBUTION, label: PT_ROUGH_LABEL,
    walkMinutes, waitMinutes, rideMinutes, distanceKm, confidence: "rough" };
}
