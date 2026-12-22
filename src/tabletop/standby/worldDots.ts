/**
 * A dotted world map for the StandBy phone, and where the sun is. Pure: no DOM.
 *
 * The land is a handful of simplified continent outlines (lon, lat), drawn by hand for a coarse dot map; at 5 degrees a dot, finer
 * coastline would not show. No map data is shipped or fetched.
 */

type Ring = [number, number][];

const LAND: Ring[] = [
  // North America
  [[-168, 66], [-156, 71], [-140, 70], [-125, 70], [-95, 72], [-80, 73], [-62, 66], [-55, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-82, 28], [-90, 30], [-97, 27], [-97, 21], [-90, 21], [-87, 16], [-83, 10], [-78, 8], [-80, 7], [-86, 12], [-92, 15], [-105, 20], [-110, 24], [-113, 31], [-117, 32], [-121, 34.4], [-123.2, 38], [-124, 40], [-124, 48], [-133, 57], [-150, 60], [-158, 57], [-165, 60]],
  // Greenland
  [[-52, 60], [-44, 60], [-22, 70], [-18, 77], [-30, 83], [-60, 82], [-72, 78], [-56, 70]],
  // South America
  [[-78, 8], [-72, 12], [-62, 11], [-52, 5], [-35, -5], [-39, -15], [-41, -22], [-46, -24.5], [-58, -35], [-65, -42], [-68, -52], [-74, -52], [-73, -40], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 0]],
  // Europe and Asia
  [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [8, 57], [5, 62], [14, 67], [22, 70], [30, 70], [40, 67], [45, 68], [60, 70], [70, 73], [80, 73], [100, 77], [112, 74], [130, 71], [150, 71], [170, 70], [180, 68], [180, 64], [170, 60], [162, 58], [156, 51], [142, 53], [140, 46], [133, 43], [127, 39], [126, 35], [122, 31], [121, 25], [110, 20], [106, 10], [104, 1], [100, 6], [98, 16], [92, 22], [88, 22], [80, 15], [77, 8], [73, 16], [72, 22], [66, 25], [57, 25], [56, 27], [50, 30], [48, 29], [51, 24], [56, 26], [59, 22], [52, 16], [44, 12], [42, 16], [39, 21], [35, 28], [33, 31], [35, 36], [27, 37], [26, 40], [24, 38], [22, 37], [19, 40], [14, 42], [16, 38], [12, 38], [8, 44], [3, 43], [0, 39], [-6, 36]],
  // Africa
  [[-17, 21], [-17, 15], [-12, 7], [-5, 5], [5, 5], [9, 4], [10, -1], [13, -6], [12, -17], [15, -27], [18, -34], [25, -34], [33, -26], [35, -20], [40, -15], [40, -5], [44, 2], [51, 11], [44, 11], [43, 13], [37, 21], [33, 28], [32, 31], [20, 32], [10, 37], [-1, 36], [-6, 36], [-10, 30], [-13, 27]],
  // Madagascar
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
  // Australia
  [[114, -22], [122, -18], [129, -15], [136, -12], [137, -16], [142, -11], [146, -19], [153, -26], [150, -37], [141, -38], [135, -35], [129, -32], [115, -34]],
  // Great Britain and Ireland
  [[-5, 50], [2, 51], [0, 54], [-3, 58], [-6, 58], [-5, 55], [-3, 53]],
  [[-10, 52], [-6, 52], [-6, 55], [-10, 54]],
  // Japan
  [[130, 31], [135, 33.5], [140.5, 34.8], [141, 36.5], [142, 40], [141, 45], [144, 43], [140, 41], [136, 36], [131, 34]],
  // Borneo, Sumatra, New Guinea
  [[109, 1], [117, 7], [119, 1], [116, -4], [110, -3]],
  [[95, 5], [106, -6], [102, -4]],
  [[131, -1], [141, -3], [150, -10], [141, -9]],
  // New Zealand
  [[172, -34], [178, -38], [174, -41], [167, -46], [171, -44]],
];

function inside(r: Ring, lon: number, lat: number): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i];
    const [xj, yj] = r[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export const isLand = (lon: number, lat: number) => LAND.some((r) => inside(r, lon, lat));

/** The map's extent: all longitudes, and the latitudes with land worth showing (no Antarctica). */
export const MAP = { lon0: -180, lon1: 180, lat0: 80, lat1: -58, step: 4.5 };

export type Dot = { lon: number; lat: number };

let cache: Dot[] | null = null;
/** Every land dot, on a STEP-degree grid. */
export function landDots(): Dot[] {
  if (cache) return cache;
  const out: Dot[] = [];
  for (let lat = MAP.lat0 - MAP.step / 2; lat > MAP.lat1; lat -= MAP.step) {
    for (let lon = MAP.lon0 + MAP.step / 2; lon < MAP.lon1; lon += MAP.step) if (isLand(lon, lat)) out.push({ lon, lat });
  }
  return (cache = out);
}

/** Where the sun is overhead at `d` (degrees): its declination and longitude. */
export function subsolar(d: Date): { lat: number; lon: number } {
  const start = Date.UTC(d.getUTCFullYear(), 0, 0);
  const day = (d.getTime() - start) / 86_400_000;
  const lat = -23.44 * Math.cos(((2 * Math.PI) / 365) * (day + 10));
  const hours = d.getUTCHours() + d.getUTCMinutes() / 60;
  let lon = -(hours - 12) * 15;
  if (lon < -180) lon += 360;
  return { lat, lon };
}

const R = Math.PI / 180;
/** How high the sun is at a place, -1..1 (above 0 is day). */
export function sunUp(lon: number, lat: number, sun: { lat: number; lon: number }): number {
  return Math.sin(lat * R) * Math.sin(sun.lat * R) + Math.cos(lat * R) * Math.cos(sun.lat * R) * Math.cos((lon - sun.lon) * R);
}

/* ---------- Places ---------- */

export const SF = { zone: "America/Los_Angeles", name: "San Francisco", lon: -122.4, lat: 37.8 };

/** Rough places for common time zones (the visitor's zone's own city, from the browser: no location is asked for). */
const ZONES: Record<string, [number, number]> = {
  "America/New_York": [-74, 40.7],
  "America/Chicago": [-87.6, 41.9],
  "America/Denver": [-105, 39.7],
  "America/Phoenix": [-112, 33.4],
  "America/Los_Angeles": [-118.2, 34],
  "America/Anchorage": [-149.9, 61.2],
  "America/Toronto": [-79.4, 43.7],
  "America/Vancouver": [-123.1, 49.3],
  "America/Mexico_City": [-99.1, 19.4],
  "America/Bogota": [-74.1, 4.7],
  "America/Lima": [-77, -12],
  "America/Sao_Paulo": [-46.6, -23.5],
  "America/Argentina/Buenos_Aires": [-58.4, -34.6],
  "America/Santiago": [-70.7, -33.4],
  "Pacific/Honolulu": [-157.9, 21.3],
  "Europe/London": [-0.1, 51.5],
  "Europe/Dublin": [-6.3, 53.3],
  "Europe/Lisbon": [-9.1, 38.7],
  "Europe/Madrid": [-3.7, 40.4],
  "Europe/Paris": [2.4, 48.9],
  "Europe/Amsterdam": [4.9, 52.4],
  "Europe/Berlin": [13.4, 52.5],
  "Europe/Rome": [12.5, 41.9],
  "Europe/Stockholm": [18.1, 59.3],
  "Europe/Warsaw": [21, 52.2],
  "Europe/Athens": [23.7, 38],
  "Europe/Istanbul": [29, 41],
  "Europe/Moscow": [37.6, 55.8],
  "Africa/Cairo": [31.2, 30],
  "Africa/Lagos": [3.4, 6.5],
  "Africa/Nairobi": [36.8, -1.3],
  "Africa/Johannesburg": [28, -26.2],
  "Asia/Dubai": [55.3, 25.2],
  "Asia/Karachi": [67, 24.9],
  "Asia/Kolkata": [77.2, 28.6],
  "Asia/Calcutta": [77.2, 28.6],
  "Asia/Dhaka": [90.4, 23.8],
  "Asia/Bangkok": [100.5, 13.8],
  "Asia/Singapore": [103.8, 1.35],
  "Asia/Jakarta": [106.8, -6.2],
  "Asia/Shanghai": [121.5, 31.2],
  "Asia/Hong_Kong": [114.2, 22.3],
  "Asia/Taipei": [121.6, 25],
  "Asia/Seoul": [127, 37.6],
  "Asia/Tokyo": [139.7, 35.7],
  "Australia/Perth": [115.9, -32],
  "Australia/Sydney": [151.2, -33.9],
  "Australia/Melbourne": [145, -37.8],
  "Pacific/Auckland": [174.8, -36.8],
};

/** The visitor's place from their time zone: a known city, else a guess from the zone's offset (its longitude) at a mid latitude. */
export function placeOf(zone: string, offsetMinutes: number): { name: string; lon: number; lat: number } {
  const name = (zone.split("/").pop() || zone).replace(/_/g, " ");
  const known = ZONES[zone];
  if (known) return { name: name === "Calcutta" ? "Kolkata" : name, lon: known[0], lat: known[1] };
  return { name, lon: Math.max(-175, Math.min(175, -offsetMinutes / 4)), lat: 30 };
}
