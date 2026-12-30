/**
 * EXPLICAÇÃO DIDÁTICA — server/global-hazards.ts
 * O que é: Desastres do mundo: GDACS, furacões NOAA NHC, terremotos USGS, com cache.
 * ⚠️ CUIDADO: fonte e hora sempre visíveis.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { unzipSync } from "fflate";
import { DOMParser } from "@xmldom/xmldom";

export type GlobalHazardKind = "cyclone" | "earthquake" | "tsunami" | "flood" | "wildfire" | "drought" | "volcano";
export type GlobalAlertLevel = "Green" | "Yellow" | "Orange" | "Red";

export interface GlobalHazardEvent {
  id: string;
  kind: GlobalHazardKind;
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  alertLevel: GlobalAlertLevel;
  source: string;
  sourceUrl: string | null;
  observedAt: string;
  country: string | null;
  severity: number | null;
  severityText: string | null;
  windSpeedKt?: number;
  pressureHpa?: number;
  movementDirectionDeg?: number;
  movementSpeedKt?: number;
  advisoryUrl?: string | null;
  trackUrl?: string | null;
  coneUrl?: string | null;
}

export interface StormTrack {
  id: string;
  name: string;
  source: string;
  coordinates: Array<[number, number]>;
}

export interface StormCone {
  id: string;
  name: string;
  source: string;
  rings: Array<Array<[number, number]>>;
}

export interface GlobalHazards {
  updatedAt: string;
  sources: string[];
  events: GlobalHazardEvent[];
  tracks: StormTrack[];
  cones: StormCone[];
}

const GDACS_URL = "https://www.gdacs.org/gdacsapi/api/Events/geteventlist/Events4App";
const NHC_URL = "https://www.nhc.noaa.gov/CurrentStorms.json";
const CACHE_MS = 10 * 60 * 1000;
const XML_ERRORS: any = {
  warning: (_level: string, _msg: string, _context?: unknown) => {},
  error: (_level: string, _msg: string, _context?: unknown) => {},
  fatalError: (_level: string, _msg: string, _context?: unknown) => {},
};
let cached: { expiresAt: number; hazards: GlobalHazards } | null = null;
let inFlight: Promise<GlobalHazards> | null = null;

function hazardKind(eventType: string): GlobalHazardKind | null {
  const kinds: Record<string, GlobalHazardKind> = {
    TC: "cyclone",
    EQ: "earthquake",
    FL: "flood",
    WF: "wildfire",
    DR: "drought",
    VO: "volcano",
  };
  return kinds[eventType] ?? null;
}

function isCurrent(value: unknown) {
  return value === true || value === "true";
}

function coordinatesFromKml(value: string): Array<[number, number]> {
  return value.trim().split(/\s+/).flatMap((tuple) => {
    const [longitude, latitude] = tuple.split(",").map(Number);
    return Number.isFinite(longitude) && Number.isFinite(latitude) ? [[longitude, latitude] as [number, number]] : [];
  });
}

function descendants(element: any, tag: string): any[] {
  if (!element) return [];
  const direct = Array.from(element.getElementsByTagName ? element.getElementsByTagName(tag) : []);
  return direct.length ? direct : Array.from(element.getElementsByTagNameNS ? element.getElementsByTagNameNS("*", tag) : []);
}

function textOf(element: any, tag: string) {
  return descendants(element, tag)[0]?.textContent?.trim() ?? "";
}

async function readKmz(url: string, stormId: string, name: string) {
  const tracks: StormTrack[] = [];
  const cones: StormCone[] = [];
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return { tracks, cones };
    const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
    const kmlPath = Object.keys(files).find((path) => path.toLowerCase().endsWith(".kml"));
    if (!kmlPath) return { tracks, cones };
    const xml = new TextDecoder().decode(files[kmlPath]);
    const document = new DOMParser({ errorHandler: XML_ERRORS }).parseFromString(xml, "application/xml");
    const root = document.documentElement;
    if (!root) return { tracks, cones };
    const placemarks = descendants(root, "Placemark");
    placemarks.forEach((placemark, index) => {
      const label = textOf(placemark, "name");
      descendants(placemark, "LineString").forEach((line) => {
        const coordinates = coordinatesFromKml(textOf(line, "coordinates"));
        if (coordinates.length > 1) tracks.push({ id: `${stormId}-track-${index}`, name: label || name, source: "NOAA NHC · trilha oficial", coordinates });
      });
      descendants(placemark, "Polygon").forEach((polygon, polygonIndex) => {
        const rings = descendants(polygon, "LinearRing")
          .map((ring) => coordinatesFromKml(textOf(ring, "coordinates")))
          .filter((ring) => ring.length >= 4);
        if (rings.length) cones.push({ id: `${stormId}-cone-${index}-${polygonIndex}`, name: label || `${name} · cone de incerteza`, source: "NOAA NHC · cone oficial", rings });
      });
    });
  } catch {
    return { tracks, cones };
  }
  return { tracks, cones };
}

async function fetchNhcStorms(): Promise<{ events: GlobalHazardEvent[]; tracks: StormTrack[]; cones: StormCone[] }> {
  try {
    const response = await fetch(NHC_URL, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`NOAA NHC respondeu ${response.status}`);
    const payload = await response.json() as { activeStorms?: Array<Record<string, unknown>> };
    const storms = (payload.activeStorms ?? []).slice(0, 12);
    const results = await Promise.all(storms.map(async (storm, index) => {
      const id = String(storm.id ?? `nhc-${index}`);
      const name = String(storm.name ?? storm.binNumber ?? "Ciclone ativo");
      const latitude = Number(storm.latitudeNumeric);
      const longitude = Number(storm.longitudeNumeric);
      const intensity = Number(storm.intensity);
      const pressure = Number(storm.pressure);
      const forecastTrack = storm.forecastTrack as { kmzFile?: string; issuance?: string } | null;
      const trackCone = storm.trackCone as { kmzFile?: string } | null;
      const publicAdvisory = storm.publicAdvisory as { url?: string } | null;
      const lastUpdate = String(storm.lastUpdate ?? new Date().toISOString());
      const classification = String(storm.classification ?? "");
      const level: GlobalAlertLevel = classification === "HU" ? "Red" : classification === "TS" || classification === "SS" ? "Orange" : "Yellow";
      const [trackData, coneData] = await Promise.all([
        forecastTrack?.kmzFile ? readKmz(forecastTrack.kmzFile, id, name) : Promise.resolve({ tracks: [], cones: [] }),
        trackCone?.kmzFile ? readKmz(trackCone.kmzFile, id, name) : Promise.resolve({ tracks: [], cones: [] }),
      ]);
      const event: GlobalHazardEvent | null = Number.isFinite(latitude) && Number.isFinite(longitude) ? {
        id,
        kind: "cyclone",
        name,
        description: `${classification || "Sistema tropical"} · pressão ${Number.isFinite(pressure) ? `${pressure} hPa` : "sem pressão disponível"}`,
        latitude,
        longitude,
        alertLevel: level,
        source: "NOAA National Hurricane Center",
        sourceUrl: publicAdvisory?.url ?? "https://www.nhc.noaa.gov/cyclones/",
        observedAt: lastUpdate,
        country: null,
        severity: Number.isFinite(intensity) ? intensity : null,
        severityText: Number.isFinite(intensity) ? `${intensity} kt` : classification,
        windSpeedKt: Number.isFinite(intensity) ? intensity : undefined,
        pressureHpa: Number.isFinite(pressure) ? pressure : undefined,
        movementDirectionDeg: Number.isFinite(Number(storm.movementDir)) ? Number(storm.movementDir) : undefined,
        movementSpeedKt: Number.isFinite(Number(storm.movementSpeed)) ? Number(storm.movementSpeed) : undefined,
        advisoryUrl: publicAdvisory?.url ?? null,
        trackUrl: forecastTrack?.kmzFile ?? null,
        coneUrl: trackCone?.kmzFile ?? null,
      } : null;
      return { event, tracks: [...trackData.tracks, ...coneData.tracks], cones: [...trackData.cones, ...coneData.cones] };
    }));
    return {
      events: results.flatMap((result) => result.event ? [result.event] : []),
      tracks: results.flatMap((result) => result.tracks),
      cones: results.flatMap((result) => result.cones),
    };
  } catch {
    return { events: [], tracks: [], cones: [] };
  }
}

async function fetchGdacsEvents(): Promise<GlobalHazardEvent[]> {
  try {
    const response = await fetch(GDACS_URL, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`GDACS respondeu ${response.status}`);
    const collection = await response.json() as { features?: Array<{ geometry?: { type?: string; coordinates?: number[] }; properties?: Record<string, any> }> };
    return (collection.features ?? []).flatMap((feature) => {
      const properties = feature.properties ?? {};
      const kind = hazardKind(String(properties.eventtype ?? ""));
      const coordinates = feature.geometry?.coordinates;
      const longitude = Number(coordinates?.[0]);
      const latitude = Number(coordinates?.[1]);
      const current = isCurrent(properties.iscurrent);
      const alertLevel = String(properties.alertlevel ?? "Green") as GlobalAlertLevel;
      if (!kind || !current || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
      return [{
        id: `gdacs-${properties.eventtype}-${properties.eventid}-${properties.episodeid}`,
        kind,
        name: String(properties.name ?? properties.description ?? "Evento ativo"),
        description: String(properties.description ?? "Evento monitorado pelo GDACS"),
        latitude,
        longitude,
        alertLevel,
        source: `GDACS · ${String(properties.source ?? "fonte internacional")}`,
        sourceUrl: typeof properties.url?.report === "string" ? properties.url.report : "https://www.gdacs.org/",
        observedAt: String(properties.datemodified ?? properties.todate ?? new Date().toISOString()),
        country: String(properties.country ?? "") || null,
        severity: Number.isFinite(Number(properties.severitydata?.severity)) ? Number(properties.severitydata.severity) : null,
        severityText: String(properties.severitydata?.severitytext ?? "") || null,
      }];
    }).slice(0, 250);
  } catch {
    return [];
  }
}

async function fetchUsgsQuakes(): Promise<GlobalHazardEvent[]> {
  try {
    const r = await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson", { signal: AbortSignal.timeout(12000) });
    if (!r.ok) return [];
    const data = await r.json() as { features?: Array<any> };
    return (data.features ?? []).flatMap((f) => {
      const [lng, lat, depth] = f.geometry?.coordinates ?? [];
      const mag = Number(f.properties?.mag);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(mag)) return [];
      const tsunami = f.properties?.tsunami === 1;
      return [{
        id: `usgs-${f.id}`, kind: tsunami ? "tsunami" as const : "earthquake" as const,
        name: tsunami ? `Terremoto com alerta de tsunami · ${f.properties.place}` : `Terremoto · ${f.properties.place}`,
        description: f.properties.title ?? "Terremoto registrado pelo USGS",
        latitude: lat, longitude: lng,
        alertLevel: (mag >= 7 ? "Red" : mag >= 6 ? "Orange" : mag >= 5 ? "Yellow" : "Green") as GlobalAlertLevel,
        source: "USGS · terremotos M4.5+ (24h)", sourceUrl: f.properties.url ?? "https://earthquake.usgs.gov/",
        observedAt: new Date(f.properties.time).toISOString(), country: null,
        severity: mag, severityText: `Magnitude ${mag.toFixed(1)} · profundidade ${Number(depth ?? 0).toFixed(0)} km${tsunami ? " · TSUNAMI" : ""}`,
      }];
    });
  } catch { return []; }
}

export async function fetchGlobalHazards(): Promise<GlobalHazards> {
  if (cached && cached.expiresAt > Date.now()) return cached.hazards;
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const [gdacsResult, nhcResult, usgsResult] = await Promise.allSettled([fetchGdacsEvents(), fetchNhcStorms(), fetchUsgsQuakes()]);
    const events = gdacsResult.status === "fulfilled" ? gdacsResult.value : [];
    const nhc = nhcResult.status === "fulfilled" ? nhcResult.value : { events: [], tracks: [], cones: [] };
    const merged = [...nhc.events];
    events.forEach((event) => {
      if (event.kind === "cyclone" && merged.some((storm) => haversineKm(storm.latitude, storm.longitude, event.latitude, event.longitude) < 250)) return;
      merged.push(event);
    });
    (usgsResult.status === "fulfilled" ? usgsResult.value : []).forEach((event) => {
      if (merged.some((e) => (e.kind === "earthquake" || e.kind === "tsunami") && haversineKm(e.latitude, e.longitude, event.latitude, event.longitude) < 100)) return;
      merged.push(event);
    });
    const hazards: GlobalHazards = {
      updatedAt: new Date().toISOString(),
      sources: [
        ...(gdacsResult.status === "fulfilled" && events.length ? ["GDACS · eventos globais ativos"] : []),
        ...(nhcResult.status === "fulfilled" && nhc.events.length ? ["NOAA NHC · posição, trilha e cone oficial"] : []),
        ...(usgsResult.status === "fulfilled" && usgsResult.value.length ? ["USGS · terremotos e tsunami"] : []),
        ...((!events.length && !nhc.events.length) ? ["modo offline · sem dados em tempo real"] : []),
      ],
      events: merged.sort((a, b) => ({ Red: 3, Orange: 2, Yellow: 1, Green: 0 }[b.alertLevel] - ({ Red: 3, Orange: 2, Yellow: 1, Green: 0 }[a.alertLevel]))),
      tracks: nhc.tracks,
      cones: nhc.cones,
    };
    cached = { expiresAt: Date.now() + CACHE_MS, hazards };
    return hazards;
  })();
  try {
    return await inFlight;
  } finally {
    inFlight = null;
  }
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRadians = (degrees: number) => degrees * Math.PI / 180;
  const latDelta = toRadians(lat2 - lat1);
  const lngDelta = toRadians(lng2 - lng1);
  const arc = Math.sin(latDelta / 2) ** 2 + Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(lngDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
}