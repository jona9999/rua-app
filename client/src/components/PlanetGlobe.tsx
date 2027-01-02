/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/PlanetGlobe.tsx
 * O que é: Globo alternativo/legado em Three.js.
 * ⚠CUIDADO: conferir se está em uso antes de mexer.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, Flame, LocateFixed, Map, MapPin, Minus, Pause, Play, Plus, RotateCcw, ShieldAlert, Wind, Waves, X } from "lucide-react";
import { CloudLightning, Snowflake, Thermometer } from "lucide-react";
import type { Post } from "@shared/schema";
import type { ClimateOutlook } from "@shared/climate-outlook";
import CesiumGlobeCanvas, { type CesiumGlobeHandle } from "@/components/CesiumGlobeCanvas";
import { aprenderComDadosGlobo, detectarAnomalias, qualidadeDados } from "@/lib/globoML";
import StreetViewPanel from "@/components/StreetViewPanel";
import FluxoElementos, { type MarinePointClient } from "@/components/FluxoElementos";
import { useQuery } from "@tanstack/react-query";
import GraficoSeletor from "@/components/GraficoSeletor";
import { lerA11y } from "@/components/AcessibilidadeTutorial";
import { atualizadoAs, dataHoraLocal, horaLocal, rotuloFuso, useTempo } from "@/lib/tempo";
import type { WeatherData } from "@/components/WeatherAlert";
import type { FeedItem } from "@/components/FeedItemCard";

export interface FeedMarker {
  id: string; categoria: string; titulo: string; mensagem: string; fonte: string;
  fonteUrl: string | null; lat: number; lng: number; criadoEm: string; local: string | null;
}

export interface GlobalWeatherPoint {
  latitude: number;
  longitude: number;
  temperatureC: number;
  apparentTemperatureC: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  windGustKmh: number;
  pressureHpa: number;
  weatherCode: number;
  capeJkg: number;
  observedAt: string;
  forecast: Array<{
    date: string;
    temperatureMinC: number;
    temperatureMaxC: number;
    apparentMaxC: number;
    precipitationMm: number;
    precipitationProbability: number;
    weatherCode: number;
    windMaxKmh: number;
    windGustMaxKmh: number;
    windDirectionDeg: number;
  }>;
}

export interface GlobalWeatherGrid {
  source: string;
  sourceUrl: string;
  resolutionDegrees: number;
  updatedAt: string;
  points: GlobalWeatherPoint[];
}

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
}

export interface GlobalHazards {
  updatedAt: string;
  sources: string[];
  events: GlobalHazardEvent[];
  tracks: Array<{ id: string; name: string; source: string; coordinates: Array<[number, number]> }>;
  cones: Array<{ id: string; name: string; source: string; rings: Array<Array<[number, number]>> }>;
}

export type VulnerabilityLayer = "water" | "food" | "poverty" | "infrastructure";

interface VulnerabilityMetric {
  value: number;
  year: number;
}

export interface GlobalVulnerabilityCountry {
  iso3: string;
  name: string;
  latitude: number;
  longitude: number;
  water: VulnerabilityMetric | null;
  food: VulnerabilityMetric | null;
  poverty: VulnerabilityMetric | null;
  infrastructure: VulnerabilityMetric | null;
}

export interface GlobalVulnerabilityData {
  source: string;
  sourceUrl: string;
  updatedAt: string;
  dataWindow: string;
  indicators: Record<VulnerabilityLayer, { id: string; label: string; unit: string; url: string }>;
  countries: GlobalVulnerabilityCountry[];
}

interface Props {
  posts: Post[];
  feedItems?: FeedItem[];
  grid?: GlobalWeatherGrid;
  hazards?: GlobalHazards;
  hazardsError?: boolean;
  onRetryHazards?: () => void;
  vulnerabilities?: GlobalVulnerabilityData;
  enso?: { period: string; anomalyC: number; phase: "el_nino_signal" | "la_nina_signal" | "neutral"; source?: string; intensidade?: string; cicloDesde?: string; transicao?: string | null; historico?: { period: string; anomalyC: number }[] };
  focusedWeather?: WeatherData;
  climateOutlook?: ClimateOutlook;
  climateOutlookLoading?: boolean;
  climateOutlookError?: boolean;
  onFocusChange: (location: { lat: number; lng: number }) => void;
  // Estatísticas da home DENTRO do globo (Jon 01/01): overlay liga/desliga salvo
  estatisticas?: { denunciasAtivas: number; riscoCritico: number; climaFoco: string; indiceRisco: number; totalDenuncias: number; previsao72h: string; ensoTexto: string };
}

export interface WindArc {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  speed: number;
  direction: number;
  observedAt: string;
  index: number;
}

interface GlobeMarkerData {
  kind: "report" | "hazard" | "vulnerability";
  lat: number;
  lng: number;
  post?: Post;
  event?: GlobalHazardEvent;
  country?: GlobalVulnerabilityCountry;
}

const ENSO_REGION = {
  type: "Feature",
  properties: { name: "Região Niño 3.4 · 5°N–5°S, 170°W–120°W" },
  geometry: {
    type: "Polygon",
    coordinates: [[[-170, -5], [-120, -5], [-120, 5], [-170, 5], [-170, -5]]],
  },
};

function colorForHeat(value: number) {
  if (value >= 42) return "#d98657";
  if (value >= 38) return "#e9a65f";
  if (value >= 34) return "#efc86e";
  if (value >= 30) return "#d9d887";
  return "#83bcc3";
}

export type WeatherLayer = "heat" | "cold" | "storms" | "rain";

function isStormSignal(point: GlobalWeatherPoint) {
  return point.weatherCode >= 95 || point.capeJkg >= 1200 || point.windGustKmh >= 75 || point.forecast.some((day, index) => index > 0 && (day.precipitationMm >= 35 || day.windGustMaxKmh >= 80 || day.weatherCode >= 95));
}

function weatherLayerColor(point: GlobalWeatherPoint, layer: WeatherLayer) {
  if (layer === "heat") return colorForHeat(point.temperatureC);
  if (layer === "cold") return point.temperatureC <= -10 ? "#537bb1" : point.temperatureC <= 0 ? "#65a3c8" : point.temperatureC <= 8 ? "#8cc6c5" : "#b6d7c1";
  if (layer === "rain") return (point.forecast[0]?.precipitationMm ?? 0) >= 20 ? "#2563eb" : "#38bdf8";
  return point.weatherCode >= 95 || point.capeJkg >= 1200 ? "#92a8d5" : point.windGustKmh >= 75 ? "#e9ba68" : "#77aeb6";
}

function formatCoordinate(lat: number, lng: number) {
  return `${Math.abs(lat).toFixed(1)}°${lat < 0 ? "S" : "N"}, ${Math.abs(lng).toFixed(1)}°${lng < 0 ? "W" : "E"}`;
}

function formatGfsTime(value?: string) { return atualizadoAs(value); }

function apparentRisk(value: number) {
  if (value >= 42) return { label: "Exposição térmica muito alta", className: "critical" };
  if (value >= 38) return { label: "Exposição térmica alta", className: "high" };
  if (value >= 34) return { label: "Calor elevado", className: "medium" };
  return { label: "Monitoramento", className: "normal" };
}

function vulnerabilityBand(country: GlobalVulnerabilityCountry, layer: VulnerabilityLayer) {
  const metric = country[layer];
  if (!metric) return "low";
  const score = layer === "food" || layer === "poverty" ? metric.value : 100 - metric.value;
  const moderateThreshold = layer === "food" ? 5 : layer === "poverty" ? 3 : 10;
  const highThreshold = layer === "food" ? 15 : layer === "poverty" ? 20 : 30;
  return score >= highThreshold ? "high" : score >= moderateThreshold ? "moderate" : "low";
}

const cacheNomes: Record<string, string> = {};
function useNomeLocal(lat: number | null, lng: number | null) {
  const [nome, setNome] = useState<string>("");
  useEffect(() => {
    if (lat == null || lng == null) { setNome(""); return; }
    const chave = `${lat.toFixed(1)},${lng.toFixed(1)}`;
    const salvo = cacheNomes[chave] ?? localStorage.getItem(`rua-local-${chave}`) ?? "";
    if (salvo) { cacheNomes[chave] = salvo; setNome(salvo); return; }
    let vivo = true;
    fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=pt`)
      .then((r) => r.json())
      .then((d) => {
        const partes = [d.city || d.locality, d.principalSubdivision, d.countryName].filter(Boolean);
        const texto = partes.length ? partes.join(", ") : (d.localityInfo?.informative?.find((i: { description?: string }) => i.description?.includes("ocean") || i.description?.includes("sea"))?.name ?? "Oceano / região sem cidade próxima");
        cacheNomes[chave] = texto; try { localStorage.setItem(`rua-local-${chave}`, texto); } catch { /* sem cache */ }
        if (vivo) setNome(texto);
      })
      .catch(() => { if (vivo) setNome(""); });
    return () => { vivo = false; };
  }, [lat, lng]);
  return nome;
}
function NomeLocal({ lat, lng }: { lat: number; lng: number }) {
  const nome = useNomeLocal(lat, lng);
  return <small>{nome || "identificando local…"}</small>;
}
function oQueAcontece(pt: GlobalWeatherPoint) {
  const partes: string[] = [];
  if (pt.apparentTemperatureC >= 38) partes.push("calor extremo, sensação muito alta");
  else if (pt.apparentTemperatureC >= 32) partes.push("calor forte");
  else if (pt.temperatureC <= -20) partes.push("frio extremo");
  else if (pt.temperatureC <= 0) partes.push("frio abaixo de zero");
  else if (pt.temperatureC <= 10) partes.push("tempo frio");
  else partes.push("temperatura amena");
  if (pt.weatherCode >= 95) partes.push("tempestade com trovões no modelo");
  else if (pt.weatherCode >= 80) partes.push("pancadas de chuva");
  else if (pt.weatherCode >= 61) partes.push("chuva");
  else if (pt.weatherCode >= 71) partes.push("neve");
  else if (pt.weatherCode >= 45) partes.push("neblina");
  if (pt.windGustKmh >= 75) partes.push(`rajadas fortes de ${pt.windGustKmh.toFixed(0)} km/h`);
  else if (pt.windSpeedKmh >= 40) partes.push(`vento forte de ${pt.windSpeedKmh.toFixed(0)} km/h`);
  const chuvaHoje = pt.forecast[0]?.precipitationMm ?? 0;
  if (chuvaHoje >= 20) partes.push(`chuva prevista hoje de ${chuvaHoje.toFixed(0)} mm`);
  return partes.join(" · ");
}

export default function PlanetGlobe({ posts, feedItems = [], grid, hazards, hazardsError, onRetryHazards, vulnerabilities, enso, focusedWeather, climateOutlook, climateOutlookLoading, climateOutlookError, onFocusChange, estatisticas }: Props) {
  useTempo();
  const globeRef = useRef<CesiumGlobeHandle | null>(null);
  const [weatherLayer, setWeatherLayer] = useState<WeatherLayer>("heat");
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 1000); return () => clearInterval(t); }, []);
  const [windEnabled, setWindEnabled] = useState(true);
  const [windForecastStep, setWindForecastStep] = useState(0);
  const [windPlayback, setWindPlayback] = useState(false);
  const [fluxoModo, setFluxoModo] = useState<"vento" | "mar" | "calor" | "frio" | "tempestade">("vento");
  const [fluxoPausado, setFluxoPausado] = useState(false);
  const { data: marine } = useQuery<{ source: string; updatedAt: string; points: MarinePointClient[] }>({
    queryKey: ["/api/marine"],
    enabled: fluxoModo === "mar",
    staleTime: 60 * 60 * 1000,
  });
  const [vulnerabilityLayer, setVulnerabilityLayer] = useState<VulnerabilityLayer | null>(null);
  const [ensoEnabled, setEnsoEnabled] = useState(true);
  const [eventsEnabled, setEventsEnabled] = useState(true);
  const [statsNerd, setStatsNerd] = useState(() => localStorage.getItem("rua-stats-nerd") !== "0"); // estatísticas pra nerds liga/desliga
  // Painéis de dados do planeta: fechar/abrir cada um (ou todos), preferência salva (Jon 31/12)
  type Painel = "controles" | "marcacoes" | "fluxo" | "desastres" | "picos";
  const [paineis, setPaineis] = useState<Record<Painel, boolean>>(() => {
    try { return { controles: true, marcacoes: true, fluxo: true, desastres: true, picos: true, ...JSON.parse(localStorage.getItem("rua-paineis-globo-v1") ?? "{}") }; }
    catch { return { controles: true, marcacoes: true, fluxo: true, desastres: true, picos: true }; }
  });
  const salvarPaineis = (novo: Record<Painel, boolean>) => { setPaineis(novo); try { localStorage.setItem("rua-paineis-globo-v1", JSON.stringify(novo)); } catch { /* ok */ } };
  const [statsGlobo, setStatsGlobo] = useState(() => localStorage.getItem("rua-stats-globo-v1") !== "0"); // estatísticas dentro do globo liga/desliga (Jon 01/01)
  const alternarStatsGlobo = (v: boolean) => { setStatsGlobo(v); try { localStorage.setItem("rua-stats-globo-v1", v ? "1" : "0"); } catch { /* ok */ } };
  const [sensibilidade, setSensibilidade] = useState(() => Number(localStorage.getItem("rua-globo-sensibilidade") ?? 1) || 1);
  const [telaCheia, setTelaCheia] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  // iPhone/Safari não aceita requestFullscreen em div: fallback CSS tela cheia (Jon 01/01)
  const alternarTelaCheia = async () => {
    const el = stageRef.current; if (!el) return;
    if (telaCheia || document.fullscreenElement) {
      setTelaCheia(false); document.body.style.overflow = "";
      if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* ok */ } }
    } else {
      setTelaCheia(true); document.body.style.overflow = "hidden";
      try { await el.requestFullscreen?.(); } catch { /* fallback CSS já ativo */ }
    }
    setTimeout(() => window.dispatchEvent(new Event("resize")), 120);
    setTimeout(() => window.dispatchEvent(new Event("resize")), 450);
  };
  useEffect(() => {
    const aoMudar = () => { if (!document.fullscreenElement && telaCheia && !stageRef.current?.classList.contains("globo-tela-cheia-css")) setTelaCheia(false); window.dispatchEvent(new Event("resize")); };
    const aoTecla = (e: KeyboardEvent) => { if (e.key === "Escape" && telaCheia) void alternarTelaCheia(); };
    document.addEventListener("fullscreenchange", aoMudar); window.addEventListener("keydown", aoTecla);
    return () => { document.removeEventListener("fullscreenchange", aoMudar); window.removeEventListener("keydown", aoTecla); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [telaCheia]);
  const [movimentoKm, setMovimentoKm] = useState(0);
  const focoAnterior = useRef<{ lat: number; lng: number } | null>(null);
  const [animDesastres, setAnimDesastres] = useState(() => localStorage.getItem("rua-anim-desastres") !== "0");
  // Marcações do globo: Todas / Nenhuma / cada categoria, preferência salva no aparelho
  type Camada = "temperatura" | "desastres" | "guerra" | "locais" | "feed" | "clima" | "politica" | "mundo";
  const [camadas, setCamadas] = useState<Record<Camada, boolean>>(() => {
    try { return { temperatura: true, desastres: true, guerra: true, locais: true, feed: true, clima: true, politica: true, mundo: true, ...JSON.parse(localStorage.getItem("rua-camadas-globo-v2") ?? "{}") }; }
    catch { return { temperatura: true, desastres: true, guerra: true, locais: true, feed: true, clima: true, politica: true, mundo: true }; }
  });
  const salvarCamadas = (novo: Record<Camada, boolean>) => { setCamadas(novo); try { localStorage.setItem("rua-camadas-globo-v2", JSON.stringify(novo)); } catch { /* ok */ } };
  const [selectedPoint, setSelectedPoint] = useState<GlobalWeatherPoint | null>(null);
  const nomePonto = useNomeLocal(selectedPoint?.latitude ?? null, selectedPoint?.longitude ?? null);
  const [localClicado, setLocalClicado] = useState<{ lat: number; lng: number } | null>(null);
  const nomeClicado = useNomeLocal(localClicado?.lat ?? null, localClicado?.lng ?? null);
  useEffect(() => {
    const alvo = localClicado ?? { lat: -12.09, lng: -41.64 };
    let vivo = true;
    const params = new URLSearchParams({ latitude: String(alvo.lat), longitude: String(alvo.lng), current: "temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,wind_direction_10m", timezone: "GMT", cell_selection: "nearest" });
    fetch(`https://api.open-meteo.com/v1/gfs?${params}`).then((r) => r.json()).then((d) => {
      const c = d?.current; if (!vivo || !Number.isFinite(c?.temperature_2m)) return;
      setTempExata({ lat: alvo.lat, lng: alvo.lng, temp: c.temperature_2m, sensacao: c.apparent_temperature, vento: c.wind_speed_10m ?? 0, rajada: c.wind_gusts_10m ?? 0, direcao: c.wind_direction_10m ?? 0, hora: c.time });
    }).catch(() => undefined);
    return () => { vivo = false; };
  }, [localClicado]);
  const pertoClicado = useMemo(() => {
    if (!localClicado) return null;
    const dist = (lat: number, lng: number) => Math.hypot(lat - localClicado.lat, lng - localClicado.lng);
    const clima = [...(grid?.points ?? [])].sort((a, b) => dist(a.latitude, a.longitude) - dist(b.latitude, b.longitude))[0] ?? null;
    const desastre = [...(hazards?.events ?? [])].sort((a, b) => dist(a.latitude, a.longitude) - dist(b.latitude, b.longitude))[0] ?? null;
    const infra = [...posts].filter((post) => post.lat != null && post.lng != null).sort((a, b) => dist(a.lat!, a.lng!) - dist(b.lat!, b.lng!))[0] ?? null;
    return { clima, desastre: desastre && dist(desastre.latitude, desastre.longitude) < 25 ? desastre : null, infra: infra && dist(infra.lat!, infra.lng!) < 5 ? infra : null };
  }, [localClicado, grid?.points, hazards?.events, posts]);
  const [selectedHazard, setSelectedHazard] = useState<GlobalHazardEvent | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<GlobalVulnerabilityCountry | null>(null);
  const [selectedFeed, setSelectedFeed] = useState<FeedMarker | null>(null);
  // Temperatura EXATA do ponto tocado/foco: busca na coordenada (GFS), não na célula da grade.
  const [tempExata, setTempExata] = useState<{ lat: number; lng: number; temp: number; sensacao: number; vento: number; rajada?: number; direcao?: number; hora: string } | null>(null);
  const { data: comunidadesData } = useQuery<{ comunidades?: Array<{ id: string; nome: string; descricao: string; cidade: string | null }> } | Array<{ id: string; nome: string; descricao: string; cidade: string | null }>>({ queryKey: ["/api/comunidades"], staleTime: 5 * 60 * 1000 });
  const feedMarkers = useMemo<FeedMarker[]>(() => {
    const marcadores: FeedMarker[] = [];
    const vistos = new Set<string>();
    for (const item of feedItems as any[]) {
      if (item.lat == null || item.lng == null) continue; // sem localização: não inventa ponto
      if (String(item.id).startsWith("hazard-")) continue; // desastre já tem marcador oficial
      let categoria = "noticias", titulo = item.title ?? item.conteudo ?? "Publicação", mensagem = item.message ?? item.conteudo ?? "", fonte = item.sourceName ?? `@${item.handle ?? item.autor ?? "comunidade"}`;
      if (item.itemType === "publicacao") { categoria = item.categoria ?? "comunidade"; titulo = `@${item.handle ?? item.autor}`; }
      else if (item.kind === "weather") categoria = "clima";
      else if (item.kind === "official") categoria = "desastres";
      else if (item.kind === "local") categoria = "infraestrutura";
      else if (String(item.sourceType ?? "").startsWith("mundo_")) categoria = "mundo";
      else if (item.kind === "news" && /prefeitura|c[âa]mara|vereador|prefeito|governo|guerra|brics/i.test(`${titulo} ${mensagem}`)) categoria = "politica";
      const chave = `${categoria}:${titulo.toLowerCase().slice(0, 70)}:${item.lat.toFixed(2)},${item.lng.toFixed(2)}`;
      if (vistos.has(chave)) continue; vistos.add(chave);
      marcadores.push({ id: String(item.id), categoria, titulo, mensagem, fonte, fonteUrl: item.sourceUrl ?? null, lat: item.lat, lng: item.lng, criadoEm: item.observedAt ?? item.createdAt, local: item.local ?? item.neighborhood ?? null });
    }
    const comunidades = Array.isArray(comunidadesData) ? comunidadesData : comunidadesData?.comunidades ?? [];
    for (const c of comunidades) {
      if (c.cidade !== "Souto Soares") continue; // só cidade conhecida com coordenada certa
      marcadores.push({ id: `comunidade-${c.id}`, categoria: "comunidade", titulo: `${c.nome}`, mensagem: c.descricao, fonte: "Comunidade R.U.A.", fonteUrl: null, lat: -12.09, lng: -41.64, criadoEm: new Date().toISOString(), local: "Souto Soares · BA" });
    }
    return marcadores.slice(0, 160);
  }, [feedItems, comunidadesData]);
  const feedSemLocal = useMemo(() => (feedItems as any[]).filter((i) => i.lat == null || i.lng == null).length, [feedItems]);
  // useMemo obrigatório: array novo a cada render (relógio 1s) reconstruía o globo = piscar.
  const feedMarkersVisiveis = useMemo(() => feedMarkers.filter((m) =>
    m.categoria === "clima" ? camadas.clima : m.categoria === "politica" ? camadas.politica : m.categoria === "mundo" ? camadas.mundo : camadas.feed), [feedMarkers, camadas]);
  // Foco inicial: Souto Soares, BA (cidade-base do projeto), não 8°N 0°E.
  const [focus, setFocus] = useState({ lat: -12.09, lng: -41.64 });
  const [altitude, setAltitude] = useState(1.05);
  const [mapMode, setMapMode] = useState(false);
  const [mapZoom, setMapZoom] = useState(11);
  const [geoError, setGeoError] = useState("");
  const [modoLocal, setModoLocal] = useState<"mundo" | "eu">("mundo");
  const [meuPonto, setMeuPonto] = useState<GlobalWeatherPoint | null>(null);
  const [minhaPosicao, setMinhaPosicao] = useState<{ lat: number; lng: number; precisao: number } | null>(null);
  const nomeMeu = useNomeLocal(minhaPosicao?.lat ?? null, minhaPosicao?.lng ?? null);
  function ondeEstou() {
    setModoLocal("eu");
    if (!navigator.geolocation) { setGeoError("Este navegador não oferece localização."); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const pts = grid?.points ?? [];
      const perto = pts.reduce<GlobalWeatherPoint | null>((melhor, pt) => {
        const d = (pt.latitude - coords.latitude) ** 2 + (pt.longitude - coords.longitude) ** 2;
        const dm = melhor ? (melhor.latitude - coords.latitude) ** 2 + (melhor.longitude - coords.longitude) ** 2 : Infinity;
        return d < dm ? pt : melhor;
      }, null);
      setMeuPonto(perto);
      setMinhaPosicao({ lat: coords.latitude, lng: coords.longitude, precisao: coords.accuracy });
      focusAt(coords.latitude, coords.longitude);
      setAltitude(0.5);
      globeRef.current?.pointOfView({ lat: coords.latitude, lng: coords.longitude, altitude: 0.5 }, 900);
    }, () => setGeoError("Permita a localização para ver onde você está."), { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  }
  const mapCenter = useRef({ lat: 8, lng: 0 });
  const focusRing = useMemo(() => {
    if (selectedPoint) return [{ lat: selectedPoint.latitude, lng: selectedPoint.longitude }];
    if (selectedHazard) return [{ lat: selectedHazard.latitude, lng: selectedHazard.longitude }];
    return [];
  }, [selectedHazard, selectedPoint]);
  const weatherPoints = useMemo(() => {
    if (!grid?.points) return [];
    if (weatherLayer === "heat" || weatherLayer === "cold") return grid.points; // planeta inteiro, sem recorte
    if (weatherLayer === "rain") return grid.points.filter((pt) => (pt.forecast[0]?.precipitationMm ?? 0) >= 1 || (pt.weatherCode >= 51 && pt.weatherCode <= 82));
    return grid.points.filter(isStormSignal);
  }, [grid?.points, weatherLayer]);
  const windArcs = useMemo<WindArc[]>(() => {
    if (!windEnabled || !grid?.points) return [];
    return grid.points.flatMap((point, index) => {
      const forecast = windForecastStep > 0 ? point.forecast[windForecastStep] : undefined;
      const speed = forecast?.windMaxKmh ?? point.windSpeedKmh;
      const direction = forecast?.windDirectionDeg ?? point.windDirectionDeg;
      if (index % 2 !== 0 || speed < 8 || Math.abs(point.latitude) > 78) return [];
      const bearing = ((direction + 180) * Math.PI) / 180;
      const length = Math.min(11, 3 + speed / 9);
      const endLat = Math.max(-82, Math.min(82, point.latitude + Math.cos(bearing) * length));
      const longitudeScale = Math.max(0.25, Math.cos((point.latitude * Math.PI) / 180));
      const rawLng = point.longitude + (Math.sin(bearing) * length) / longitudeScale;
      const endLng = ((rawLng + 540) % 360) - 180;
      return [{
        startLat: point.latitude,
        startLng: point.longitude,
        endLat,
        endLng,
        speed,
        direction,
        observedAt: forecast?.date ?? point.observedAt,
        index,
      }];
    });
  }, [grid?.points, windEnabled, windForecastStep]);
  const mlGlobo = useMemo(() => { const pts = grid?.points ?? []; return { anomalias: detectarAnomalias(pts), qualidade: qualidadeDados(pts, 264), aprendizado: aprenderComDadosGlobo(pts) }; }, [grid?.points]);
  const convectionCells = useMemo(() => grid?.points.filter(isStormSignal).length ?? 0, [grid?.points]);
  const picos = useMemo(() => {
    const pts = grid?.points ?? [];
    const separados = (ordenados: GlobalWeatherPoint[]) => {
      const escolhidos: GlobalWeatherPoint[] = [];
      for (const pt of ordenados) {
        if (escolhidos.every((e) => Math.abs(e.latitude - pt.latitude) + Math.abs(e.longitude - pt.longitude) >= 30)) escolhidos.push(pt);
        if (escolhidos.length >= 5) break;
      }
      return escolhidos;
    };
    return {
      calor: separados([...pts].sort((a, b) => b.temperatureC - a.temperatureC)),
      frio: separados([...pts].sort((a, b) => a.temperatureC - b.temperatureC)),
    };
  }, [grid?.points]);

  useEffect(() => {
    function aoFocar(evento: Event) {
      const detalhe = (evento as CustomEvent<{ lat: number; lng: number }>).detail;
      if (!detalhe) return;
      setFocus({ lat: detalhe.lat, lng: detalhe.lng });
      onFocusChange({ lat: detalhe.lat, lng: detalhe.lng });
      globeRef.current?.pointOfView({ lat: detalhe.lat, lng: detalhe.lng, altitude: 1.1 }, 900);
    }
    window.addEventListener("ruaFocus", aoFocar);
    return () => window.removeEventListener("ruaFocus", aoFocar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!windPlayback) return;
    const timer = window.setInterval(() => setWindForecastStep((step) => (step + 1) % 4), 2600);
    return () => window.clearInterval(timer);
  }, [windPlayback]);
  const trackPaths = useMemo(() => hazards?.tracks.map((track) => ({
    ...track,
    path: track.coordinates.map(([lng, lat]) => ({ lat, lng })),
  })) ?? [], [hazards?.tracks]);
  const coneFeatures = useMemo(() => hazards?.cones.map((cone) => ({
    type: "Feature",
    properties: { layer: "cyclone-cone", label: cone.name, source: cone.source },
    geometry: { type: "Polygon", coordinates: cone.rings },
  })) ?? [], [hazards?.cones]);
  const ensoFeature = { ...ENSO_REGION, properties: { ...ENSO_REGION.properties, layer: "enso", source: "NOAA CPC" } };
  const visiblePolygons = [...(ensoEnabled ? [ensoFeature] : []), ...coneFeatures];
  const eventMarkers = hazards?.events ?? [];
  const vulnerabilityMarkers = useMemo(() => {
    if (!vulnerabilityLayer) return [];
    return (vulnerabilities?.countries ?? []).filter((country) => country[vulnerabilityLayer] != null);
  }, [vulnerabilities?.countries, vulnerabilityLayer]);
  // ✅ mapPosts declarado ANTES de globeMarkers
  const mapPosts = useMemo(() => posts.filter((post) => post.lat != null && post.lng != null), [posts]);
  const globeMarkers = useMemo<GlobeMarkerData[]>(() => [
    ...mapPosts.map((post) => ({ kind: "report" as const, lat: post.lat!, lng: post.lng!, post })),
    ...(eventsEnabled ? eventMarkers.map((event) => ({ kind: "hazard" as const, lat: event.latitude, lng: event.longitude, event })) : []),
    ...vulnerabilityMarkers.map((country) => ({ kind: "vulnerability" as const, lat: country.latitude, lng: country.longitude, country })),
  ], [eventMarkers, eventsEnabled, mapPosts, vulnerabilityMarkers]);
  const heatForecast = useMemo(() => {
    if (!grid?.points.length) return [];
    return grid.points[0].forecast.slice(1, 4).map((day, forecastIndex) => {
      const dayIndex = forecastIndex + 1;
      const rankedPoints = [...grid.points].sort((a, b) => {
        if (weatherLayer === "cold") return a.forecast[dayIndex].temperatureMinC - b.forecast[dayIndex].temperatureMinC;
        if (weatherLayer === "storms") {
          const stormScore = (point: GlobalWeatherPoint) => (point.forecast[dayIndex].weatherCode >= 95 ? 4 : point.forecast[dayIndex].weatherCode >= 80 ? 2 : 0) + (point.forecast[dayIndex].windGustMaxKmh >= 80 ? 3 : 0) + (point.forecast[dayIndex].precipitationMm >= 35 ? 2 : 0);
          return stormScore(b) - stormScore(a);
        }
        return b.forecast[dayIndex].apparentMaxC - a.forecast[dayIndex].apparentMaxC;
      });
      return { date: day.date, topPoints: rankedPoints.slice(0, 4), dayIndex };
    });
  }, [grid?.points, weatherLayer]);

  function focusAt(lat: number, lng: number) {
    const ant = focoAnterior.current;
    if (ant) { const R = 6371, dLa = (lat - ant.lat) * Math.PI / 180, dLo = (lng - ant.lng) * Math.PI / 180; const h = Math.sin(dLa / 2) ** 2 + Math.cos(ant.lat * Math.PI / 180) * Math.cos(lat * Math.PI / 180) * Math.sin(dLo / 2) ** 2; setMovimentoKm(2 * R * Math.asin(Math.sqrt(h))); }
    focoAnterior.current = { lat, lng };
    const next = { lat, lng };
    setFocus(next);
    mapCenter.current = next;
    onFocusChange(next);
  }

  function handleZoom(view: { lat: number; lng: number; altitude: number }) {
    const nextAltitude = Math.max(0.06, Math.min(6, view.altitude));
    setAltitude(nextAltitude);
    mapCenter.current = { lat: view.lat, lng: view.lng };
  }

  function adjustZoom(direction: -1 | 1) {
    if (mapMode) {
      const nextZoom = Math.max(2, Math.min(19, mapZoom + direction * 1.5));
      if (direction < 0 && nextZoom <= 5) {
        returnToPlanet();
        return;
      }
      setMapZoom(nextZoom);
      return;
    }
    const next = Math.max(0.14, Math.min(5.5, altitude - direction * 0.35));
    globeRef.current?.pointOfView({ lat: focus.lat, lng: focus.lng, altitude: next }, 650);
    setAltitude(next);
  }

  function locateUser() {
    setGeoError("");
    if (!navigator.geolocation) {
      setGeoError("Este navegador não oferece localização.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        focusAt(coords.latitude, coords.longitude);
        setMapMode(false);
        setAltitude(0.22);
        globeRef.current?.pointOfView({ lat: coords.latitude, lng: coords.longitude, altitude: 0.22 }, 900);
      },
      () => setGeoError("Permita a localização para focar sua região."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  }

  function returnToPlanet() {
    setMapMode(false);
    setSelectedPoint(null);
    setAltitude(2.35);
  }

  const focusedRisk = focusedWeather?.forecast.reduce((highest, day) => {
    const dayValue = day.temperatureMax ?? -Infinity;
    const highestValue = highest?.temperatureMax ?? -Infinity;
    return dayValue > highestValue ? day : highest;
  }, focusedWeather.forecast[0]);

  return (
    <section className="planet-monitor" aria-label="Globo terrestre com vento, calor e sinais climáticos">
      <header className="planet-monitor-header">
        <div>
          <span className="planet-kicker"><i /> MONITORAMENTO PLANETÁRIO · GFS + NOAA</span>
          <h2>{mapMode ? "Mapa de ruas" : weatherLayer === "heat" ? "Terra · temperatura do ar" : weatherLayer === "cold" ? "Terra · massas de ar frio" : weatherLayer === "rain" ? "Terra · chuva prevista hoje" : "Terra · tempestades e convecção"}</h2>
        </div>
        <div className="planet-live-state"><span>{grid ? `${grid.points.length} células globais` : "Carregando grade global"} · {hazards?.events.length ?? 0} eventos ativos</span><b>{grid ? formatGfsTime(grid.points[0]?.observedAt) : "—"}</b></div>
      </header>

      <div className="planet-paineis-barra" role="group" aria-label="Abrir e fechar dados do planeta">
        <span>DADOS DO PLANETA</span>
        <button onClick={() => salvarPaineis({ controles: false, marcacoes: false, fluxo: false, desastres: false, picos: false })}>Fechar todos</button>
        <button onClick={() => salvarPaineis({ controles: true, marcacoes: true, fluxo: true, desastres: true, picos: true })}>Abrir todos</button>
        <button aria-pressed={statsGlobo} className={statsGlobo ? "ativa" : ""} onClick={() => alternarStatsGlobo(!statsGlobo)}>Estatísticas no globo {statsGlobo ? <ChevronUp /> : <ChevronDown />}</button>
        {([["controles", "Controles"], ["marcacoes", "Marcações"], ["fluxo", "Fluxo"], ["desastres", "Desastres"], ["picos", "Picos"]] as const).map(([id, rotulo]) => (
          <button key={id} aria-expanded={paineis[id]} className={paineis[id] ? "ativa" : ""} onClick={() => salvarPaineis({ ...paineis, [id]: !paineis[id] })}>{rotulo} {paineis[id] ? <ChevronUp /> : <ChevronDown />}</button>
        ))}
      </div>
      {paineis.controles && <div className="planet-layer-controls" role="group" aria-label="Camadas do globo">
        <div className="planet-weather-modes" role="radiogroup" aria-label="Tipo de previsão no globo">
          <button role="radio" aria-checked={weatherLayer === "heat"} className={weatherLayer === "heat" ? "selected heat" : ""} onClick={() => { setWeatherLayer("heat"); setFluxoModo("calor"); }}><Flame /> Calor</button>
          <button role="radio" aria-checked={weatherLayer === "cold"} className={weatherLayer === "cold" ? "selected cold" : ""} onClick={() => { setWeatherLayer("cold"); setFluxoModo("frio"); }}><Snowflake /> Ar frio</button>
          <button role="radio" aria-checked={weatherLayer === "storms"} className={weatherLayer === "storms" ? "selected storms" : ""} onClick={() => { setWeatherLayer("storms"); setFluxoModo("tempestade"); }}><CloudLightning /> Tempestades</button>
        </div>
        <button className={windEnabled ? "active wind" : ""} aria-pressed={windEnabled} onClick={() => { setWindEnabled((value) => !value); setFluxoModo("vento"); }}><Wind /> Ventos</button>
        <button className={fluxoModo === "mar" ? "active wind" : ""} aria-pressed={fluxoModo === "mar"} onClick={() => setFluxoModo("mar")}><Waves /> Mar / ondas</button>
        <button aria-pressed={fluxoPausado} onClick={() => setFluxoPausado((v) => !v)}>{fluxoPausado ? <Play /> : <Pause />} {fluxoPausado ? "Animar fluxo" : "Pausar fluxo"}</button>
        <button className={ensoEnabled ? "active enso" : ""} aria-pressed={ensoEnabled} onClick={() => setEnsoEnabled((value) => !value)}><AlertTriangle /> El Niño / La Niña</button>
        <button className={eventsEnabled ? "active events" : ""} aria-pressed={eventsEnabled} onClick={() => setEventsEnabled((value) => !value)}><Map /> Eventos oficiais</button>
        <button className={vulnerabilityLayer ? "active vulnerabilities" : ""} aria-pressed={vulnerabilityLayer != null} onClick={() => { setVulnerabilityLayer((layer) => layer ? null : "water"); setSelectedCountry(null); }}><ShieldAlert /> Vulnerabilidades</button>
        <button className="locate-button" onClick={locateUser}><LocateFixed /> Minha região</button>
        <button onClick={() => { setFocus({ lat: -12.09, lng: -41.64 }); setAltitude(1.05); globeRef.current?.pointOfView({ lat: -12.09, lng: -41.64, altitude: 1.05 }, 800); }}><RotateCcw /> Recentrar no Brasil</button>
        <GraficoSeletor />
        <button aria-pressed={telaCheia} onClick={() => void alternarTelaCheia()}><Map /> {telaCheia ? "Sair da tela cheia" : "Tela cheia"}</button>
      </div>}
      {paineis.marcacoes && <div className="planet-camadas" role="group" aria-label="Marcações do globo">
        <span>MARCAÇÕES:</span><button aria-pressed={statsNerd} className={statsNerd?"ativa":""} onClick={()=>{const v=!statsNerd;setStatsNerd(v);localStorage.setItem("rua-stats-nerd",v?"1":"0");}}>Estatísticas pra nerds</button>
        <button aria-pressed={animDesastres} className={animDesastres ? "ativa" : ""} onClick={() => { const v = !animDesastres; setAnimDesastres(v); localStorage.setItem("rua-anim-desastres", v ? "1" : "0"); }}>Animação dos desastres</button>
        <button onClick={() => salvarCamadas({ temperatura: true, desastres: true, guerra: true, locais: true, feed: true, clima: true, politica: true, mundo: true })}>Todas</button>
        <button onClick={() => salvarCamadas({ temperatura: false, desastres: false, guerra: false, locais: false, feed: false, clima: false, politica: false, mundo: false })}>Nenhuma</button>
        <button aria-pressed={ensoEnabled} className={ensoEnabled ? "ativa" : ""} onClick={() => setEnsoEnabled((v) => !v)}>El Niño / La Niña</button>
        {([["temperatura", "Temperatura"], ["desastres", "Desastres"], ["guerra", "Risco de guerra"], ["locais", "Locais (continentes/países/cidades)"], ["feed", "Feed/denúncias"], ["clima", "Clima"], ["politica", "Política"], ["mundo", "Mundo ao vivo (guerras/fome/crises)"]] as const).map(([id, rotulo]) => (
          <button key={id} aria-pressed={camadas[id]} className={camadas[id] ? "ativa" : ""} onClick={() => salvarCamadas({ ...camadas, [id]: !camadas[id] })}>{rotulo}</button>
        ))}
      </div>}
      {paineis.controles && vulnerabilityLayer && (
        <div className="planet-vulnerability-controls" role="group" aria-label="Indicador de vulnerabilidade">
          {([["water", "Água"], ["food", "Alimentação"], ["poverty", "Pobreza"], ["infrastructure", "Energia"]] as const).map(([layer, label]) => (
            <button key={layer} className={vulnerabilityLayer === layer ? "selected" : ""} aria-pressed={vulnerabilityLayer === layer} onClick={() => { setVulnerabilityLayer(layer); setSelectedCountry(null); }}>{label}</button>
          ))}
          <span>{vulnerabilities ? `${vulnerabilityMarkers.length} países com dado · Banco Mundial atualizado ${vulnerabilities.updatedAt}` : "Carregando indicadores do Banco Mundial"}</span>
        </div>
      )}
      {geoError && <p className="planet-inline-error" role="status">{geoError}</p>}

      {paineis.fluxo && <div className="planet-wind-timeline" role="group" aria-label="Linha do tempo da previsão de vento">
        <div className="planet-wind-timeline-label"><Wind /><span>FLUXO DE VENTO</span><b>{windForecastStep === 0 ? "AGORA" : `D+${windForecastStep}`}</b></div>
        <div className="planet-wind-timeline-steps">
          {["Agora", "+24 h", "+48 h", "+72 h"].map((label, step) => (
            <button key={label} className={windForecastStep === step ? "selected" : ""} aria-pressed={windForecastStep === step} onClick={() => { setWindPlayback(false); setWindForecastStep(step); }}>{label}</button>
          ))}
          <button className="planet-wind-play" aria-label={windPlayback ? "Pausar animação do vento" : "Reproduzir previsão do vento"} title={windPlayback ? "Pausar" : "Reproduzir previsão"} onClick={() => setWindPlayback((playing) => !playing)}>{windPlayback ? <Pause /> : <Play />}</button>
        </div>
        <span className="planet-wind-resolution">
          {fluxoModo === "mar"
            ? `Open-Meteo Marine · ondas/SST · ${marine ? `${marine.points.length} pontos · atualizado às ${horaLocal(marine.updatedAt)} (${rotuloFuso()})` : "carregando"} · correntes oceânicas ainda sem fonte`
            : fluxoModo === "frio"
              ? "Frente fria estimada pelo modelo GFS (heurística visual, não carta sinótica oficial)"
              : fluxoModo === "calor"
                ? "Domos de calor aparente GFS · sinal de modelo, não classificação oficial de onda de calor"
                : "GFS · grade 10° · partículas advectadas pelo vento do modelo · passo diário"}
        </span>
      </div>}

      {paineis.desastres && <div className="planet-desastres" aria-live="polite">
        <div className="planet-picos-head"><b>Risco de guerra — toque pra ver no globo</b><span>zonas públicas monitoradas</span></div>
        <div className="planet-desastres-lista">
          {[["Ucrânia · guerra ativa",48.4,31.2],["Gaza · conflito ativo",31.4,34.4],["Sudão · guerra civil",15.6,32.5],["Mianmar · conflito interno",21.9,95.9],["Estreito de Taiwan · tensão",24.5,119.5],["Mar do Sul da China · tensão",16.5,112.5],["Cuba · tensão monitorada",21.5,-78.5]].map(([nome,lat,lng]:any)=>(
            <button key={nome} className="desastre red" onClick={()=>{salvarCamadas({...camadas,guerra:true}); setLocalClicado({lat,lng}); focusAt(lat,lng); globeRef.current?.pointOfView({lat,lng,altitude:0.7},900); document.querySelector(".planet-stage")?.scrollIntoView({behavior:"smooth",block:"center"});}}>
              <strong>✕ {nome}</strong><small>Toque: câmera voa pro local exato no globo</small>
            </button>))}
        </div>
        <div className="planet-picos-head"><b>Infraestrutura — toque pra ver no globo</b><span>denúncias com localização</span></div>
        <div className="planet-desastres-lista">
          {feedMarkers.filter(m=>m.categoria==="infraestrutura").slice(0,8).map(m=>(
            <button key={m.id} className="desastre yellow" onClick={()=>{setSelectedFeed(m); focusAt(m.lat,m.lng); globeRef.current?.pointOfView({lat:m.lat,lng:m.lng,altitude:0.5},900); document.querySelector(".planet-stage")?.scrollIntoView({behavior:"smooth",block:"center"});}}>
              <strong>{m.titulo}</strong><small>{m.mensagem}</small><small>{m.local ?? ""} · {m.fonte}</small>
            </button>))}
          {!feedMarkers.some(m=>m.categoria==="infraestrutura") && <small>Nenhuma denúncia de infraestrutura com localização agora.</small>}
        </div>
        <a className="planet-risco-link" href="/risco-guerras">Risco de guerras — ver zonas e notícias →</a>
        <div className="planet-picos-head"><b>Alertas de desastres naturais</b><span>{hazardsError ? "fontes oficiais indisponíveis agora" : hazards ? `${hazards.events.length} eventos ativos · ${hazards.sources.join(" · ")} · atualizado às ${horaLocal(hazards.updatedAt)} (${rotuloFuso()})` : "carregando eventos oficiais…"}</span></div>
        <small>Animação ilustrativa no local exato de cada evento real (espiral do ciclone, ondas do terremoto/tsunami, água da enchente, chamas do incêndio, erupção do vulcão) — não é imagem ao vivo do desastre.</small>
        {hazardsError && <button className="planet-retry" onClick={onRetryHazards}>Tentar de novo</button>}
        <div className="planet-desastres-lista">
          {[...(hazards?.events ?? [])].sort((a,b)=>({Red:0,Orange:1,Yellow:2,Green:3}[a.alertLevel]-{Red:0,Orange:1,Yellow:2,Green:3}[b.alertLevel]) || +new Date(b.observedAt)-+new Date(a.observedAt)).slice(0, 8).map((ev) => (
            <button key={ev.id} className={`desastre ${ev.alertLevel.toLowerCase()}`} onClick={() => { setSelectedHazard(ev); setSelectedPoint(null); focusAt(ev.latitude, ev.longitude); globeRef.current?.pointOfView({ lat: ev.latitude, lng: ev.longitude, altitude: 0.7 }, 900); document.querySelector(".planet-stage")?.scrollIntoView({behavior:"smooth",block:"center"}); }}>
              <strong>{{ cyclone: "Ciclone", earthquake: "Terremoto", tsunami: "Tsunami/maremoto", flood: "Enchente", wildfire: "Incêndio", drought: "☀Seca", volcano: "Vulcão" }[ev.kind]} · alerta {{Red:"vermelho",Orange:"laranja",Yellow:"amarelo",Green:"verde"}[ev.alertLevel]}</strong>
              <small>{ev.name}{ev.country ? ` · ${ev.country}` : ""}</small>
              <small>{ev.severityText ?? ev.description}</small>
              <small>Fonte: {ev.source} · {new Date(ev.observedAt).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</small>
            </button>
          ))}
          {hazards && !hazards.events.length && <small>Nenhum evento ativo nas fontes oficiais agora.</small>}
        </div>
        {(hazards?.events.length ?? 0) > 8 && <a className="planet-risco-link" href="/feed">Ver todos os {hazards!.events.length} desastres no feed →</a>}
      </div>}
      {paineis.picos && (weatherLayer === "heat" || weatherLayer === "cold") && (
        <div className="planet-picos" aria-live="polite">
          <div className="planet-picos-head">
            <b>{weatherLayer === "heat" ? "Picos de calor agora" : "Picos de frio agora"}</b>
            <span>{grid ? `globo clean realista · continentes → países → cidades por zoom · manchas suaves de 576 pontos reais (grade 10° GFS) · atualizado às ${horaLocal(grid.updatedAt)} (${rotuloFuso()}) · toque num local pra ver o dado exato dele` : "carregando grade global"}</span>
          </div>
          <div className="planet-modo-local" role="tablist" aria-label="Onde ver">
            <button role="tab" aria-selected={modoLocal === "eu"} className={modoLocal === "eu" ? "selected" : ""} onClick={ondeEstou}>Onde eu estou</button>
            <button role="tab" aria-selected={modoLocal === "mundo"} className={modoLocal === "mundo" ? "selected" : ""} onClick={() => setModoLocal("mundo")}>Mundo inteiro</button>
          </div>
          {modoLocal === "eu" ? (
            <div className="planet-picos-lista">
              {meuPonto ? (
                <button onClick={() => { setSelectedPoint(meuPonto); globeRef.current?.pointOfView({ lat: meuPonto.latitude, lng: meuPonto.longitude, altitude: 0.5 }, 800); }}>
                  <strong>{meuPonto.temperatureC.toFixed(1)}°C · sensação {meuPonto.apparentTemperatureC.toFixed(1)}°C</strong>
                  <small>{nomeMeu || "identificando seu local…"}{minhaPosicao ? ` · GPS ±${Math.round(minhaPosicao.precisao)} m · ${formatCoordinate(minhaPosicao.lat, minhaPosicao.lng)}` : ""}</small>
                  <small>{oQueAcontece(meuPonto)} · vento {meuPonto.windSpeedKmh.toFixed(0)} km/h</small>
                </button>
              ) : <small>{geoError || "Toque em “Onde eu estou” e permita a localização."}</small>}
            </div>
          ) : (
          <div className="planet-picos-lista">
            {(weatherLayer === "heat" ? picos.calor : picos.frio).map((pt) => (
              <button key={`${pt.latitude}-${pt.longitude}`} onClick={() => { setSelectedPoint(pt); focusAt(pt.latitude, pt.longitude); globeRef.current?.pointOfView({ lat: pt.latitude, lng: pt.longitude, altitude: 1.1 }, 800); }}>
                <strong>{pt.temperatureC.toFixed(1)}°C</strong>
                <NomeLocal lat={pt.latitude} lng={pt.longitude} />
                <small>{formatCoordinate(pt.latitude, pt.longitude)} · {oQueAcontece(pt)}</small>
              </button>
            ))}
          </div>
          )}
          <div className="planet-escala" aria-label="Escala de temperatura: 35 graus laranja forte, 40 vermelho, 45 vermelho escuro"><span>-45°</span><i /><span>5°</span><i className="meio" /><span>25°</span><i className="quente" /><span>35° </span><i className="extremo" /><span>40° </span><span>45°+</span></div><small>Calor extremo em vermelho: 35°+ laranja forte · 40°+ vermelho vivo · 45°+ vermelho escuro</small>
        </div>
      )}
      <div ref={stageRef} className={`planet-stage ${mapMode ? "street-view" : ""} ${telaCheia ? "globo-tela-cheia-css" : ""}`}>
        {!mapMode && statsNerd && (
          <div className="nasa-telemetria" aria-label="Telemetria do globo">
            <div className="nasa-missao"><span className="nasa-dot" /> R.U.A. // MONITORAMENTO PLANETÁRIO <button className="nasa-fechar" aria-label="Fechar telemetria" title="Fechar (reabre em Marcações › Estatísticas pra nerds)" onClick={() => { setStatsNerd(false); localStorage.setItem("rua-stats-nerd", "0"); }}><X /></button></div>
            <div className="nasa-grade">
              <span>UTC<b>{agora.toISOString().slice(11, 19)}</b></span>
              <span>LOCAL<b>{agora.toLocaleTimeString("pt-BR", { hour12: false })}</b></span>
              <span>LAT<b>{focus.lat.toFixed(2)}°</b></span>
              <span>LON<b>{focus.lng.toFixed(2)}°</b></span>
              <span>ALT<b>{Math.round(altitude * 6378).toLocaleString("pt-BR")} km</b></span>
              <span>NÍVEL<b>{altitude > 1.67 ? "CONTINENTES" : altitude > 0.72 ? "PAÍSES" : "CIDADES"}</b></span>
              <span>TEMP<b>{tempExata ? `${tempExata.temp.toFixed(1)}°C` : "—"}</b></span>
              <span>SENSAÇÃO<b>{tempExata ? `${tempExata.sensacao.toFixed(1)}°C` : "—"}</b></span>
              <span>VENTO<b>{tempExata ? `${tempExata.vento.toFixed(0)} km/h` : "—"}</b></span>
              <span>RAJADA<b>{tempExata?.rajada != null ? `${tempExata.rajada.toFixed(0)} km/h` : "—"}</b></span>
              <span>MOVIMENTO<b>{movimentoKm.toFixed(0)} km</b></span>
              <span>ML RISCO<b>{mlGlobo.aprendizado ? `${mlGlobo.aprendizado.risco} · ${mlGlobo.aprendizado.rotulo}` : "aprendendo"}</b></span>
              <span>FEED<b>{feedMarkers.length} pontos</b></span>
              <span>EVENTOS<b>{hazards?.events.length ?? 0}</b></span>
              <span>FONTE<b>GFS · NOAA · GDACS</b></span><span>ML ANOMALIAS<b>{mlGlobo.anomalias.length}</b></span><span>DADOS<b>{mlGlobo.qualidade.nota}% {mlGlobo.qualidade.rotulo}</b></span>
            </div>
            <div className="nasa-escala"><i /><small>{altitude > 1.67 ? "≈ 5.000 km" : altitude > 0.72 ? "≈ 2.000 km" : "≈ 500 km"}</small></div>
          </div>
        )}
        {!mapMode && statsGlobo && estatisticas && (
          <div className="globo-estatisticas" aria-label="Estatísticas da R.U.A. dentro do globo">
            <div className="globo-estatisticas-head"><span>ESTATÍSTICAS · SINAIS DE RISCO</span><button aria-label="Tirar estatísticas do globo" title="Tirar do globo (recoloca em Dados do planeta › Estatísticas no globo)" onClick={() => alternarStatsGlobo(false)}><X /></button></div>
            <div className="globo-estatisticas-grade">
              <span>ATIVAS<b>{estatisticas.denunciasAtivas}</b></span>
              <span>CRÍTICO<b className="critico">{estatisticas.riscoCritico}</b></span>
              <span>CLIMA<b>{estatisticas.climaFoco}</b></span>
              <span>ÍNDICE<b>{estatisticas.indiceRisco}</b></span>
              <span>TOTAL<b>{estatisticas.totalDenuncias}</b></span>
              <span>72H<b>{estatisticas.previsao72h}</b></span>
              <span>ENSO<b>{estatisticas.ensoTexto}</b></span>
              <span>EVENTOS<b>{hazards?.events.length ?? 0}</b></span>
            </div>
            <small>Leitura dos relatos recebidos — não é previsão oficial.</small>
          </div>
        )}
        {!mapMode && <div className="nasa-reticula" aria-hidden="true"><i className="tl" /><i className="tr" /><i className="bl" /><i className="br" /></div>}
        {!mapMode && <div className="planet-touch-hint">Arraste pra girar · pinça pra zoom · toque num ponto</div>}
        {!mapMode && (
          <div className="globo-dentro" aria-label="Controles dentro do globo">
            <div className="globo-dentro-marcacoes" role="group" aria-label="Marcações dentro do globo">
              <button aria-pressed={weatherLayer === "heat"} className={weatherLayer === "heat" ? "ativa" : ""} onClick={() => { setWeatherLayer("heat"); salvarCamadas({ ...camadas, temperatura: true }); }}>Calor</button>
              <button aria-pressed={weatherLayer === "rain"} className={weatherLayer === "rain" ? "ativa" : ""} onClick={() => setWeatherLayer("rain")}>Chuva</button>
              <button aria-pressed={weatherLayer === "storms"} className={weatherLayer === "storms" ? "ativa" : ""} onClick={() => setWeatherLayer("storms")}>Tempestades</button>
              <button aria-pressed={camadas.temperatura} className={camadas.temperatura ? "ativa" : ""} onClick={() => salvarCamadas({ ...camadas, temperatura: !camadas.temperatura })}>Temperatura</button>
              <button aria-pressed={camadas.guerra} className={camadas.guerra ? "ativa" : ""} onClick={() => salvarCamadas({ ...camadas, guerra: !camadas.guerra })}>Guerra</button>
              <button aria-pressed={camadas.desastres} className={camadas.desastres ? "ativa" : ""} onClick={() => salvarCamadas({ ...camadas, desastres: !camadas.desastres })}>Desastres</button>
            </div>
            <div className="globo-dentro-movimento" role="group" aria-label="Botões de movimento do globo">
              <button aria-label="Mover globo para cima" onClick={() => { const lat = Math.min(80, focus.lat + 12 * sensibilidade); focusAt(lat, focus.lng); globeRef.current?.pointOfView({ lat, lng: focus.lng, altitude }, 500); }}>↑</button>
              <button aria-label="Mover globo para esquerda" onClick={() => { const lng = ((focus.lng - 15 * sensibilidade + 540) % 360) - 180; focusAt(focus.lat, lng); globeRef.current?.pointOfView({ lat: focus.lat, lng, altitude }, 500); }}>←</button>
              <button aria-label="Mover globo para direita" onClick={() => { const lng = ((focus.lng + 15 * sensibilidade + 540) % 360) - 180; focusAt(focus.lat, lng); globeRef.current?.pointOfView({ lat: focus.lat, lng, altitude }, 500); }}>→</button>
              <button aria-label="Mover globo para baixo" onClick={() => { const lat = Math.max(-80, focus.lat - 12 * sensibilidade); focusAt(lat, focus.lng); globeRef.current?.pointOfView({ lat, lng: focus.lng, altitude }, 500); }}>↓</button>
              <button aria-label={telaCheia ? "Sair da tela cheia do globo" : "Tela cheia do globo"} aria-pressed={telaCheia} onClick={() => void alternarTelaCheia()}>{telaCheia ? "✕" : "⛶"}</button>
            </div>
            <label className="globo-sensibilidade">Sensibilidade {sensibilidade.toFixed(1)}x
              <input type="range" min={0.5} max={2} step={0.1} value={sensibilidade} aria-label="Sensibilidade do globo" onChange={(e) => { const v = Number(e.target.value); setSensibilidade(v); try { localStorage.setItem("rua-globo-sensibilidade", String(v)); } catch { /* ok */ } }} />
            </label>
          </div>
        )}
        {mapMode ? (
          <div className="planet-street-map">
            <StreetViewPanel lat={focus.lat} lng={focus.lng} zoom={mapZoom} />
          </div>
        ) : (
          <CesiumGlobeCanvas
            ref={globeRef}
            posts={camadas.feed ? mapPosts : []}
            feedMarkers={feedMarkersVisiveis}
            mostrarTemperatura={camadas.temperatura}
            sensibilidade={sensibilidade}
            mostrarGuerra={camadas.guerra}
            mostrarLocais={camadas.locais}
            onFeedClick={(m) => { setSelectedFeed(m); focusAt(m.lat, m.lng); }}
            weatherPoints={weatherPoints}
            weatherLayer={weatherLayer}
            windArcs={windArcs}
            hazards={hazards}
            eventsEnabled={eventsEnabled && camadas.desastres}
            vulnerabilityCountries={vulnerabilityMarkers}
            vulnerabilityLayer={vulnerabilityLayer}
            ensoEnabled={ensoEnabled}
            animacaoDesastres={animDesastres}
            ensoPhase={enso?.phase}
            ensoAnomalyC={enso?.anomalyC}
            reduzirMovimento={lerA11y().reduzirMovimento}
            initialFocus={focus}
            initialAltitude={altitude}
            onPointClick={(point) => {
              setSelectedPoint(point);
              setSelectedHazard(null);
              setSelectedCountry(null);
              focusAt(point.latitude, point.longitude);
            }}
            onHazardClick={(event) => {
              setSelectedHazard(event);
              setSelectedCountry(null);
              setSelectedPoint(null);
              focusAt(event.latitude, event.longitude);
            }}
            onCountryClick={(country) => {
              setSelectedCountry(country);
              setSelectedHazard(null);
              setSelectedPoint(null);
              focusAt(country.latitude, country.longitude);
            }}
            onGlobeClick={(lat, lng) => { focusAt(lat, lng); setLocalClicado({ lat, lng }); }}
            onZoom={handleZoom}
          />
        )}
        {/* Fluxo 2D removido: partículas equirretangulares não acompanhavam a câmera Cesium (dessincronia no toque). Ventos seguem como arcos Cesium sincronizados. */}

        <div className="planet-controls">
          <button aria-label="Aproximar" onClick={() => adjustZoom(1)}><Plus /></button>
          <button aria-label="Afastar" onClick={() => adjustZoom(-1)}><Minus /></button>
          {mapMode ? (
            <button aria-label="Voltar ao planeta" title="Voltar ao globo" onClick={returnToPlanet}><RotateCcw /></button>
          ) : (
            <button
              aria-label="Abrir Street View"
              title="Abrir Street View do local focado"
              onClick={() => {
                setMapZoom(Math.max(12, Math.min(18, Math.round(18 - altitude * 12))));
                setMapMode(true);
              }}
            ><MapPin /></button>
          )}
        </div>
        {!mapMode && <div className="planet-coordinate-readout"><Map /> FOCO {formatCoordinate(focus.lat, focus.lng)} · ALTITUDE {altitude.toFixed(2)}</div>}
      </div>

      {localClicado && (
        <aside className="planet-local-card" aria-live="polite">
          <div><span>LOCAL TOCADO · {formatCoordinate(localClicado.lat, localClicado.lng)}</span><h3>{nomeClicado || "Identificando país, estado e cidade…"}</h3></div>
          <button aria-label="Fechar local" onClick={() => setLocalClicado(null)}>✕</button>
          {tempExata && Math.abs(tempExata.lat - localClicado.lat) < 0.01 ? <p><b>Temperatura exata deste ponto:</b> {tempExata.temp.toFixed(1)}°C (ar real) · sensação {tempExata.sensacao.toFixed(1)}°C · vento {tempExata.vento.toFixed(0)} km/h · GFS {tempExata.hora?.slice(11, 16)} UTC.</p> : pertoClicado?.clima && <p><b>Clima (grade próxima):</b> {pertoClicado.clima.temperatureC.toFixed(1)}°C, sensação {pertoClicado.clima.apparentTemperatureC.toFixed(1)}°C · {oQueAcontece(pertoClicado.clima)} · vento {pertoClicado.clima.windSpeedKmh.toFixed(0)} km/h.</p>}
          {pertoClicado?.desastre ? <p><b>Desastre próximo:</b> {pertoClicado.desastre.name} — {pertoClicado.desastre.severityText ?? pertoClicado.desastre.description} ({pertoClicado.desastre.source}).</p> : <p><b>Desastres:</b> nenhum evento oficial próximo deste local agora.</p>}
          {pertoClicado?.infra ? <p><b>Infraestrutura:</b> {pertoClicado.infra.title} — {(pertoClicado.infra as { description?: string }).description ?? "denúncia registrada na R.U.A."}</p> : <p><b>Infraestrutura:</b> nenhuma denúncia da R.U.A. perto daqui ainda. Toque no + pra registrar.</p>}
        </aside>
      )}
      
      {selectedFeed && (
        <aside className="planet-local-card" aria-live="polite">
          <div><span>FEED NO GLOBO · {selectedFeed.categoria.toUpperCase()}{selectedFeed.local ? ` · ${selectedFeed.local}` : ""}</span><h3>{selectedFeed.titulo}</h3></div>
          <button aria-label="Fechar item do feed" onClick={() => setSelectedFeed(null)}>✕</button>
          <p>{selectedFeed.mensagem}</p>
          <p><b>Fonte:</b> {selectedFeed.fonte} · {new Date(selectedFeed.criadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>
          <p><a href="/feed">Ver no feed →</a>{selectedFeed.fonteUrl ? <> · <a href={selectedFeed.fonteUrl} target="_blank" rel="noreferrer">Fonte original</a></> : null}</p>
        </aside>
      )}
      <p className="planet-feed-globo-nota">Tudo do feed com localização aparece no globo: {feedMarkers.length} marcadores por categoria (toque num ponto){feedSemLocal ? ` · ${feedSemLocal} itens sem localização ficam só no feed, sem ponto inventado` : ""}.</p>
      {ensoEnabled && enso && (
        <section className="enso-painel" aria-live="polite" data-testid="enso-painel">
          <b>{enso.phase === "el_nino_signal" ? "El Niño" : enso.phase === "la_nina_signal" ? "La Niña" : "Pacífico neutro"}{enso.intensidade && enso.phase !== "neutral" ? ` ${enso.intensidade}` : ""}</b>
          <span>Índice ONI (Niño 3.4): {enso.anomalyC >= 0 ? "+" : ""}{enso.anomalyC.toFixed(2)}°C · período {enso.period} · ciclo atual desde {enso.cicloDesde ?? enso.period}</span>
          {enso.transicao && <span>{enso.transicao}</span>}
          <span>{enso.phase === "el_nino_signal" ? "A faixa laranja/vermelha pulsante no Pacífico é a água quente empurrada pra leste (perto da América do Sul); as setas mostram o vento enfraquecido e o frio subindo fica fraco." : enso.phase === "la_nina_signal" ? "A faixa azul pulsante no Pacífico é a água fria subindo forte perto da América do Sul, com o vento empurrando a água quente pra oeste." : "A faixa discreta no Pacífico mostra o oceano perto do normal, sem El Niño nem La Niña."}</span>
          <small>Animação ilustrativa do mecanismo, intensidade pelo ONI real — não é previsão nem imagem de satélite ao vivo. Fonte oficial: NOAA Climate Prediction Center (ONI/ERSST), atualização mensal — não é tempo real. A troca de ciclo só acontece quando o índice oficial cruza ±0,5°C, nunca por previsão. Região destacada no globo: Pacífico equatorial (170°W–120°W).</small>
        </section>
      )}
      <details className="planet-legend-wrap"><summary>Legenda e fontes</summary><div className="planet-legend">
        <span><i className="heat" /> Temperatura do ar real GFS (sensação separada no cartão)</span>
        <span><i className="cold" /> Ar frio · mínimas GFS</span>
        <span><i className="storm" /> Tempestades · WMO/CAPE/rajada</span>
        <span><i className="wind" /> Vento GFS · direção + velocidade</span>
        <span><i className="enso" /> Niño 3.4 · índice NOAA</span>
        <span><i className="hazard" /> Eventos GDACS/NHC · posições ativas</span>
        <span><i className="cone" /> Cone oficial NHC · incerteza</span>
        <b>{grid?.source ?? "NOAA GFS / Open-Meteo"}{grid?.points.length ? ` · grade ${grid.resolutionDegrees}°` : ""}</b>
      </div></details>

      {vulnerabilityLayer && (
        <div className="planet-vulnerability-summary" aria-live="polite">
          <div><span className="planet-vulnerability-ramp"><i /><i /><i /></span><span>Menor</span><b>{vulnerabilities?.indicators[vulnerabilityLayer].label ?? "Indicador"}</b><span>Maior vulnerabilidade</span></div>
          <p>Observações mais recentes por país, não uma previsão: os anos variam e muitos indicadores ainda são de 2024 ou anteriores. Anos sem dado publicado, incluindo 2027, ficam sem estimativa. Os marcadores ficam nas capitais; países sem dado aparecem sem marcador. Energia é proxy de infraestrutura (acesso à eletricidade), não mede qualidade nem continuidade do serviço.</p>
        </div>
      )}

      <section className="planet-flow" aria-label="Fluxograma de sinais atmosféricos e limites de previsão">
        <div className="planet-flow-heading"><span>LEITURA DE CONVECÇÃO · GFS</span><b>{convectionCells} células com sinal</b></div>
        <div className="planet-flow-steps">
          <div><span>01 · MODELO</span><b>CAPE + rajadas</b><small>energia e vento de superfície</small></div>
          <i aria-hidden="true">›</i>
          <div><span>02 · SINAL</span><b>Convecção</b><small>chuva intensa ou tempestade</small></div>
          <i aria-hidden="true">›</i>
          <div><span>03 · LIMITES</span><b>Tornado: não avaliado</b><small>falta cisalhamento vertical</small></div>
          <i aria-hidden="true">·</i>
          <div className="marine-limit"><Waves /><b>Marés: sem dado</b><small>grade não inclui modelo oceânico</small></div>
        </div>
      </section>

      <section className="planet-forecast" aria-label="Previsão global para os próximos três dias">
        <header><div><span>PROJEÇÃO GLOBAL · GFS</span><h3>{weatherLayer === "heat" ? "Maior sensação térmica prevista" : weatherLayer === "cold" ? "Menores mínimas previstas · sinal de ar frio" : "Maior sinal convectivo previsto"}</h3></div><b>D+1 · D+3</b></header>
        {!grid?.points.length && !focusedWeather?.forecast?.length ? (
          <p className="planet-data-caveat">Sem dados meteorológicos atuais. A fonte está indisponível; previsões de contingência não são exibidas como dados reais.</p>
        ) : focusedWeather?.forecast?.length ? (
          <div className="planet-forecast-days local">
            {focusedWeather.forecast.slice(0, 3).map((day) => (
              <article key={day.date} className={`forecast-${day.alertLevel}`}>
                <span>{new Date(`${day.date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit" })}</span>
                <strong>{day.temperatureMax == null ? "—" : `${day.temperatureMax.toFixed(1)}°C`}</strong>
                <small>{day.description} · chuva {day.precipitationProbability}%</small>
              </article>
            ))}
          </div>
        ) : (
          <div className="planet-forecast-days">
            {heatForecast.map(({ date, topPoints, dayIndex }) => {
              const rankValue = (point: GlobalWeatherPoint) => weatherLayer === "heat"
                ? point.forecast[dayIndex].apparentMaxC
                : weatherLayer === "cold"
                  ? -point.forecast[dayIndex].temperatureMinC
                  : Math.max(point.forecast[dayIndex].weatherCode >= 95 ? 100 : 0, point.forecast[dayIndex].windGustMaxKmh, point.forecast[dayIndex].precipitationMm);
              const selectedValue = (point: GlobalWeatherPoint) => weatherLayer === "heat"
                ? `${point.forecast[dayIndex].apparentMaxC.toFixed(1)}°C`
                : weatherLayer === "cold"
                  ? `${point.forecast[dayIndex].temperatureMinC.toFixed(1)}°C`
                  : point.forecast[dayIndex].weatherCode >= 95
                    ? `WMO ${point.forecast[dayIndex].weatherCode}`
                    : `${point.forecast[dayIndex].windGustMaxKmh.toFixed(0)} km/h`;
              const hotspot = [...topPoints].sort((a, b) => rankValue(b) - rankValue(a))[0];
              return (
              <article key={date}>
                <span>{new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit" })}</span>
                <strong>{hotspot ? selectedValue(hotspot) : "—"}</strong>
                <small>{weatherLayer === "heat" ? "maior sensação térmica" : weatherLayer === "cold" ? "menor mínima do modelo" : "sinal convectivo/rajada"} · possíveis cenários</small>
                {topPoints.slice(0, 2).map((point) => (
                  <button key={`${date}-${point.latitude}-${point.longitude}`} onClick={() => {
                    setSelectedPoint(point);
                    setSelectedHazard(null);
                    focusAt(point.latitude, point.longitude);
                    globeRef.current?.pointOfView({ lat: point.latitude, lng: point.longitude, altitude: 1.1 }, 800);
                  }}>{formatCoordinate(point.latitude, point.longitude)} · {selectedValue(point)}</button>
                ))}
              </article>
              );
            })}
          </div>
        )}
        <p className="planet-data-caveat">Grade GFS global (~10° entre pontos). Calor/frio/tempestades são sinais de modelo, não alertas oficiais nem atribuição causal ao El Niño. Frentes são indicativas. Ciclones e cones aparecem apenas quando publicados por NHC/GDACS; o cone representa incerteza, não impacto garantido.</p>
      </section>

      <section className="climate-outlook" aria-label="Tendência climática probabilística para 30 dias">
        <header>
          <div><span>ENSEMBLE SAZONAL · 30 DIAS</span><h3>Tendência de temperatura e chuva</h3></div>
          <b>{climateOutlook ? `${climateOutlook.ensembleMembers} membros` : "TENDÊNCIA, NÃO ALERTA"}</b>
        </header>
        {climateOutlook ? (
          <>
            <div className="climate-outlook-summary">
              <div><span>Temperatura média mediana</span><b>{climateOutlook.summary.medianTemperatureC.toFixed(1)}°C</b></div>
              <div><span>Chuva acumulada mediana</span><b>{climateOutlook.summary.medianPrecipitationMm.toFixed(1)} mm</b></div>
              <div><span>Membros mais quentes que a normal</span><b>{climateOutlook.summary.aboveNormalTemperatureMembersPct == null ? "sem normal" : `${climateOutlook.summary.aboveNormalTemperatureMembersPct}%`}</b></div>
              <div><span>Membros com chuva abaixo da normal</span><b>{climateOutlook.summary.belowNormalPrecipitationMembersPct == null ? "sem normal" : `${climateOutlook.summary.belowNormalPrecipitationMembersPct}%`}</b></div>
            </div>
            <div className="climate-outlook-periods">
              {climateOutlook.periods.map((period) => (
                <article key={period.startDate}>
                  <b>{new Date(`${period.startDate}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}–{new Date(`${period.endDate}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</b>
                  <span>{period.temperatureP10C.toFixed(1)}–{period.temperatureP90C.toFixed(1)}°C · {period.precipitationP10Mm.toFixed(1)}–{period.precipitationP90Mm.toFixed(1)} mm</span>
                  <small>Acima da normal: {period.aboveNormalTemperatureMembersPct == null ? "—" : `${period.aboveNormalTemperatureMembersPct}%`} · chuva abaixo: {period.belowNormalPrecipitationMembersPct == null ? "—" : `${period.belowNormalPrecipitationMembersPct}%`}</small>
                </article>
              ))}
            </div>
            <p className="planet-data-caveat">
              Frequência de membros do ensemble acima/abaixo da normal climatológica de {climateOutlook.climatologyYears || "—"} anos, não probabilidade calibrada nem previsão de desastre. Chuva abaixo da normal não confirma seca. Avisos oficiais continuam em GDACS/NHC.{" "}
              <a href={climateOutlook.sourceUrl} target="_blank" rel="noreferrer">Projeção</a>
              {" · "}
              <a href={climateOutlook.climatologySourceUrl} target="_blank" rel="noreferrer">Normal histórica</a>
            </p>
          </>
        ) : climateOutlookLoading ? (
          <p className="planet-data-caveat">Carregando ensemble sazonal e normal climatológica para o ponto selecionado.</p>
        ) : climateOutlookError ? (
          <p className="planet-data-caveat">Não foi possível obter o ensemble de 30 dias. Nenhum dado simulado será exibido.</p>
        ) : (
          <p className="planet-data-caveat">Selecione um ponto no globo para carregar uma tendência climática de 30 dias. Isso não prevê a data nem o local exato de um desastre.</p>
        )}
      </section>

      {selectedHazard && (
        <aside className={`planet-focus-card ${selectedHazard.alertLevel === "Red" ? "critical" : selectedHazard.alertLevel === "Orange" ? "high" : "medium"}`} aria-live="polite">
          <div><span>{selectedHazard.source} · {selectedHazard.alertLevel.toUpperCase()} · {formatCoordinate(selectedHazard.latitude, selectedHazard.longitude)}</span><h3>{selectedHazard.name}</h3></div>
          <p>{selectedHazard.description}{selectedHazard.country ? ` · ${selectedHazard.country}` : ""}{selectedHazard.windSpeedKt == null ? "" : ` · vento ${selectedHazard.windSpeedKt} kt`}{selectedHazard.pressureHpa == null ? "" : ` · pressão ${selectedHazard.pressureHpa} hPa`}{selectedHazard.movementDirectionDeg == null ? "" : ` · deslocamento ${selectedHazard.movementDirectionDeg}° a ${selectedHazard.movementSpeedKt ?? 0} kt`}. Observado: {dataHoraLocal(selectedHazard.observedAt)} ({rotuloFuso()}).</p>
          {selectedHazard.sourceUrl && <a href={selectedHazard.sourceUrl} target="_blank" rel="noreferrer">Abrir aviso oficial</a>}
          <button aria-label="Fechar evento selecionado" onClick={() => setSelectedHazard(null)}><X /></button>
          {selectedHazard.kind === "cyclone" && <div className="planet-data-caveat">A trilha e o cone vêm do NHC quando disponíveis; o cone é incerteza de trajetória, não área garantida de impacto. Em outras bacias, acompanhe os avisos GDACS/JTWC/RSMC na fonte do evento.</div>}
        </aside>
      )}
      {selectedCountry && vulnerabilityLayer && selectedCountry[vulnerabilityLayer] && vulnerabilities && (
        <aside className={`planet-focus-card ${vulnerabilityBand(selectedCountry, vulnerabilityLayer)}`} aria-live="polite">
          <div><span>INDICADOR SOCIAL · {selectedCountry.iso3} · OBSERVAÇÃO {selectedCountry[vulnerabilityLayer]!.year}</span><h3>{selectedCountry.name}</h3></div>
          <p><b>{selectedCountry[vulnerabilityLayer]!.value.toFixed(1)}%</b> · {vulnerabilities.indicators[vulnerabilityLayer].label.toLowerCase()} · {vulnerabilities.indicators[vulnerabilityLayer].unit}. O valor descreve o país, não a localização exata do marcador, e pode ocultar desigualdades locais.</p>
          <p>Uso recomendado: validar a necessidade com instituições e comunidades locais antes de definir prioridades ou distribuir recursos. Este indicador apoia triagem; não substitui diagnóstico de campo.</p>
          <a href={vulnerabilities.indicators[vulnerabilityLayer].url} target="_blank" rel="noreferrer">Fonte: Banco Mundial · série {vulnerabilities.indicators[vulnerabilityLayer].id}</a>
          <button aria-label="Fechar país selecionado" onClick={() => setSelectedCountry(null)}><X /></button>
        </aside>
      )}
      {selectedPoint && (
        <aside className={`planet-focus-card ${apparentRisk(selectedPoint.apparentTemperatureC).className}`} aria-live="polite">
          <div><span>FOCO SELECIONADO · {formatCoordinate(selectedPoint.latitude, selectedPoint.longitude)}</span><h3>{nomePonto || apparentRisk(selectedPoint.apparentTemperatureC).label}</h3></div>
          <p><b>O que está acontecendo:</b> {oQueAcontece(selectedPoint)}. Agora: {selectedPoint.temperatureC.toFixed(1)}°C · sensação aparente {selectedPoint.apparentTemperatureC.toFixed(1)}°C · vento {selectedPoint.windSpeedKmh.toFixed(1)} km/h a {selectedPoint.windDirectionDeg.toFixed(0)}°. Validade do modelo: {dataHoraLocal(selectedPoint.observedAt)} ({rotuloFuso()}).</p>
          <button aria-label="Fechar foco selecionado" onClick={() => setSelectedPoint(null)}><X /></button>
          {selectedPoint.apparentTemperatureC >= 34 ? (
            <div className="planet-vulnerable-guidance">
              <b>Calor aparente elevado · medidas de proteção</b>
              <span>Bebês: priorize ambiente fresco e roupa leve; nunca deixe no carro nem cubra o carrinho ao sol. Siga a rotina de alimentação orientada pelo pediatra.</span>
              <span>Idosos e cardiopatas: reduzam esforço nos horários quentes e procurem local fresco. Não alterem remédios nem restrições de líquidos sem orientação clínica.</span>
              <span>Confusão, desmaio, dor no peito ou falta de ar: ligue 192. A previsão não substitui alertas da Defesa Civil (199).</span>
            </div>
          ) : null}
        </aside>
      )}
      {geoError && <span className="sr-only" role="status">{geoError}</span>}
    </section>
  );
}