/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/CesiumGlobeCanvas.tsx
 * O que é: Motor do globo Cesium: satélite, gradiente de temperatura, marcadores desastre/guerra/infra.
 * ⛔ NÃO voltar pra overlay 2D (dessincroniza o toque) nem baixar resolução (borra).
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type * as Cesium from "cesium";
import type { Post } from "@shared/schema";
import { aprenderErro } from "@/lib/selfHealing";
import type {
  GlobalHazardEvent,
  GlobalHazards,
  GlobalVulnerabilityCountry,
  GlobalWeatherPoint,
  VulnerabilityLayer,
  WeatherLayer,
  WindArc,
  FeedMarker,
} from "@/components/PlanetGlobe";

const EARTH_RADIUS_METERS = 6_378_137;
const ESRI_IMAGERY_URL = "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer";
type CesiumLibrary = typeof import("cesium");

declare global {
  interface Window {
    CESIUM_BASE_URL?: string;
    Cesium?: CesiumLibrary;
  }
}

let cesiumLoadPromise: Promise<CesiumLibrary> | null = null;

function loadCesium(): Promise<CesiumLibrary> {
  // SEMPRE definir: o script já vem no index.html, então window.Cesium existe
  // antes daqui — sem isto, Workers/Assets podem resolver errado no Safari.
  window.CESIUM_BASE_URL = "/cesium/";
  if (window.Cesium) return Promise.resolve(window.Cesium as CesiumLibrary);
  if (cesiumLoadPromise) return cesiumLoadPromise;
  cesiumLoadPromise = new Promise<CesiumLibrary>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-cesium-bundle]");
    const script = existing ?? document.createElement("script");
    const onLoad = () => {
      const lib = window.Cesium as CesiumLibrary | undefined;
      if (lib) resolve(lib);
      else reject(new Error("Cesium carregou sem expor o objeto global"));
    };
    const onError = () => reject(new Error("Não foi possível carregar o bundle Cesium"));
    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    if (!existing) {
      script.src = "/cesium/Cesium.js";
      script.async = true;
      script.dataset.cesiumBundle = "true";
      document.head.appendChild(script);
    }
  }).catch((error: unknown) => {
    cesiumLoadPromise = null;
    throw error;
  });
  return cesiumLoadPromise;
}

export interface CesiumGlobeHandle {
  pointOfView: (view: { lat: number; lng: number; altitude: number }, duration?: number) => void;
}

interface Props {
  posts: Post[];
  feedMarkers?: FeedMarker[];
  onFeedClick?: (marker: FeedMarker) => void;
  mostrarTemperatura?: boolean;
  sensibilidade?: number; // 0.5 lento .. 2 rápido (Jon 01/01)
  mostrarGuerra?: boolean;
  mostrarLocais?: boolean;
  weatherPoints: GlobalWeatherPoint[];
  weatherLayer: WeatherLayer;
  windArcs: WindArc[];
  hazards?: GlobalHazards;
  eventsEnabled: boolean;
  vulnerabilityCountries: GlobalVulnerabilityCountry[];
  vulnerabilityLayer: VulnerabilityLayer | null;
  ensoEnabled: boolean;
  animacaoDesastres?: boolean; // animação ilustrativa por tipo no local do evento real
  ensoPhase?: "el_nino_signal" | "la_nina_signal" | "neutral";
  ensoAnomalyC?: number; // ONI real NOAA CPC (mensal) — intensidade da animação
  reduzirMovimento?: boolean; // acessibilidade: congela a animação ENSO
  initialFocus: { lat: number; lng: number };
  initialAltitude: number;
  onPointClick: (point: GlobalWeatherPoint) => void;
  onHazardClick: (event: GlobalHazardEvent) => void;
  onCountryClick: (country: GlobalVulnerabilityCountry) => void;
  onGlobeClick: (lat: number, lng: number) => void;
  onZoom: (view: { lat: number; lng: number; altitude: number }) => void;
}

function vulnerabilityColor(country: GlobalVulnerabilityCountry, layer: VulnerabilityLayer) {
  const metric = country[layer];
  if (!metric) return "#ffffff";
  const score = layer === "food" || layer === "poverty" ? metric.value : 100 - metric.value;
  if (score >= (layer === "food" ? 15 : layer === "poverty" ? 20 : 30)) return "#ed7667";
  if (score >= (layer === "food" ? 5 : layer === "poverty" ? 3 : 10)) return "#e7b455";
  return "#68cdb7";
}

function weatherColor(point: GlobalWeatherPoint, layer: WeatherLayer) {
  if (layer === "rain") return (point.forecast[0]?.precipitationMm ?? 0) >= 20 ? "#2563eb" : "#38bdf8";
  if (layer === "storms") return point.weatherCode >= 95 || point.capeJkg >= 1200 ? "#92a8d5" : "#e9ba68";
  const [r, g, b] = corTemperatura(point.temperatureC);
  return `rgb(${r},${g},${b})`;
}

// Escala contínua de temperatura (interpolação RGB entre paradas) — sem degraus.
const ESCALA_TEMP: Array<[number, number, number, number]> = [
  [-45, 30, 27, 110], [-35, 49, 46, 180], [-25, 29, 100, 230], [-15, 2, 150, 220],
  [-5, 56, 200, 248], [5, 45, 220, 180], [15, 150, 230, 60], [22, 250, 210, 30],
  [28, 251, 150, 50], [35, 255, 110, 0], [40, 255, 0, 0], [45, 200, 0, 25], [50, 140, 0, 40],
];
function corTemperatura(t: number): [number, number, number] {
  const stops = ESCALA_TEMP;
  if (t <= stops[0][0]) return [stops[0][1], stops[0][2], stops[0][3]];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, r0, g0, b0] = stops[i - 1];
      const [t1, r1, g1, b1] = stops[i];
      const f = (t - t0) / (t1 - t0);
      return [Math.round(r0 + (r1 - r0) * f), Math.round(g0 + (g1 - g0) * f), Math.round(b0 + (b1 - b0) * f)];
    }
  }
  const last = stops[stops.length - 1];
  return [last[1], last[2], last[3]];
}

export interface PontoFino { latitude: number; longitude: number; temperatureC: number }

// Grade fina 10° (16×36 = 576 pontos reais do GFS; 7,5° estoura o limite/min do Open-Meteo) buscada direto do
// aparelho do usuário — não gasta a cota do IP compartilhado do servidor.
// Cache de 1h no aparelho; sem ela, cai pra grade 15° do servidor.
let gradeFinaMemoria: { ts: number; pontos: PontoFino[] } | null = null;
async function buscarGradeFina(): Promise<PontoFino[]> {
  const HORA = 60 * 60 * 1000;
  if (gradeFinaMemoria && Date.now() - gradeFinaMemoria.ts < HORA) return gradeFinaMemoria.pontos;
  try {
    const salvo = JSON.parse(localStorage.getItem("rua-grade-fina-v1") ?? "null") as { ts: number; pontos: PontoFino[] } | null;
    if (salvo && salvo.pontos && salvo.pontos.length > 400 && Date.now() - salvo.ts < HORA) {
      gradeFinaMemoria = salvo;
      return salvo.pontos;
    }
  } catch { /* cache ilegível: busca de novo */ }
  const lats = Array.from({ length: 16 }, (_, i) => -75 + i * 10);
  const lngs = Array.from({ length: 36 }, (_, i) => -180 + i * 10);
  const faixas: number[][] = [];
  for (let i = 0; i < lats.length; i += 8) faixas.push(lats.slice(i, i + 8));
  const respostas = await Promise.all(faixas.map(async (faixa) => {
    const coords = faixa.flatMap((latitude) => lngs.map((longitude) => ({ latitude, longitude })));
    const params = new URLSearchParams({
      latitude: coords.map((c) => c.latitude).join(","),
      longitude: coords.map((c) => c.longitude).join(","),
      current: "temperature_2m", timezone: "GMT", cell_selection: "nearest",
    });
    const r = await fetch(`https://api.open-meteo.com/v1/gfs?${params}`);
    if (!r.ok) throw new Error(`grade fina ${r.status}`);
    const payload = await r.json() as Array<{ latitude: number; longitude: number; current?: { temperature_2m?: number } }>;
    return (Array.isArray(payload) ? payload : []).flatMap((item, idx) =>
      Number.isFinite(item.current?.temperature_2m)
        ? [{ latitude: coords[idx].latitude, longitude: coords[idx].longitude, temperatureC: item.current!.temperature_2m! }]
        : []);
  }));
  const pontos = respostas.flat();
  if (pontos.length < 400) throw new Error("grade fina incompleta");
  gradeFinaMemoria = { ts: Date.now(), pontos };
  try { localStorage.setItem("rua-grade-fina-v1", JSON.stringify(gradeFinaMemoria)); } catch { /* sem espaço: segue em memória */ }
  return pontos;
}

// Textura equirretangular interpolada (bilinear suavizado) a partir da grade
// regular: manchas orgânicas sem quadrados, exatas nos pontos medidos.
// Gerada 1× por conjunto de dados e aplicada como material no Cesium
// (sincronizada à câmera — nunca overlay 2D).
const texturaCache = new Map<string, HTMLCanvasElement>();
function texturaTemperatura(pontos: PontoFino[]): HTMLCanvasElement | null {
  if (pontos.length < 24) return null;
  const chave = `${pontos.length}:${pontos[0].temperatureC.toFixed(1)}:${pontos[pontos.length - 1].temperatureC.toFixed(1)}`;
  const emCache = texturaCache.get(chave);
  if (emCache) return emCache;
  const lats = Array.from(new Set(pontos.map((p) => p.latitude))).sort((a, b) => a - b);
  const lngs = Array.from(new Set(pontos.map((p) => p.longitude))).sort((a, b) => a - b);
  if (lats.length < 3 || lngs.length < 3) return null;
  const grade = new Map<string, number>();
  pontos.forEach((p) => grade.set(`${p.latitude},${p.longitude}`, p.temperatureC));
  const valor = (lat: number, lng: number) => grade.get(`${lat},${lng}`) ?? 15;
  const passoLat = lats[1] - lats[0];
  const passoLng = lngs[1] - lngs[0];
  const suave = (f: number) => f * f * (3 - 2 * f);
  const W = 1440, H = 720;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const lat = 90 - ((y + 0.5) / H) * 180;
    const latClamp = Math.max(lats[0], Math.min(lats[lats.length - 1], lat));
    const fi = (latClamp - lats[0]) / passoLat;
    const i0 = Math.min(lats.length - 2, Math.floor(fi));
    const fy = suave(Math.max(0, Math.min(1, fi - i0)));
    for (let x = 0; x < W; x++) {
      const lng = -180 + ((x + 0.5) / W) * 360;
      const fj = (lng - lngs[0]) / passoLng;
      const j0 = ((Math.floor(fj) % lngs.length) + lngs.length) % lngs.length;
      const j1 = (j0 + 1) % lngs.length;
      const fx = suave(fj - Math.floor(fj));
      const t00 = valor(lats[i0], lngs[j0]), t01 = valor(lats[i0], lngs[j1]);
      const t10 = valor(lats[i0 + 1], lngs[j0]), t11 = valor(lats[i0 + 1], lngs[j1]);
      const t = (t00 * (1 - fx) + t01 * fx) * (1 - fy) + (t10 * (1 - fx) + t11 * fx) * fy;
      const [r, g, b] = corTemperatura(t);
      const idx = (y * W + x) * 4;
      img.data[idx] = r; img.data[idx + 1] = g; img.data[idx + 2] = b;
      // Bem visível, mais forte nos extremos, continentes ainda legíveis
      img.data[idx + 3] = Math.round(255 * (t >= 40 ? 0.82 : t >= 35 ? 0.72 : Math.min(0.62, 0.42 + Math.abs(t - 14) / 160))); // calor extremo vermelho vivo e visível
    }
  }
  ctx.putImageData(img, 0, 0);
  texturaCache.clear();
  texturaCache.set(chave, canvas);
  return canvas;
}


// Hierarquia de texto por zoom (Jon 30/12): longe só continentes, médio países, perto cidades.
// Coordenadas reais aproximadas do centro/capital; distanceDisplayCondition controla a faixa.
const CONTINENTES = [
  { nome: "AMÉRICA DO SUL", lat: -14, lng: -58 }, { nome: "AMÉRICA DO NORTE", lat: 42, lng: -102 },
  { nome: "ÁFRICA", lat: 6, lng: 19 }, { nome: "EUROPA", lat: 50, lng: 16 },
  { nome: "ÁSIA", lat: 44, lng: 88 }, { nome: "OCEANIA", lat: -25, lng: 134 },
  { nome: "ANTÁRTIDA", lat: -82, lng: 20 },
];
const PAISES = [
  ["Brasil",-10,-53],["Argentina",-35,-65],["Chile",-32,-71],["Peru",-9,-75],["Colômbia",4,-73],["Venezuela",7,-66],["México",23,-102],["Estados Unidos",39,-98],["Canadá",56,-106],["Cuba",21.5,-78.5],
  ["Reino Unido",54,-2],["França",47,2],["Espanha",40,-4],["Portugal",39.5,-8],["Alemanha",51,10],["Itália",42.8,12.8],["Ucrânia",49,32],["Rússia",60,90],["Turquia",39,35],
  ["Egito",27,30],["Nigéria",9.5,8],["Etiópia",9.5,39.5],["Quênia",0.5,37.5],["Angola",-12.5,17.5],["África do Sul",-29,25],["Arábia Saudita",24,45],["Irã",32,53],["Iraque",33,44],
  ["Índia",21,78],["Paquistão",30,70],["China",34,104],["Japão",37,138],["Coreia do Sul",36.5,128],["Indonésia",-2.5,118],["Austrália",-25,134],["Nova Zelândia",-42,173],
] as const;
const CIDADES = [
  ["Souto Soares",-12.09,-41.64],["Salvador",-12.97,-38.5],["São Paulo",-23.55,-46.63],["Rio de Janeiro",-22.91,-43.17],["Brasília",-15.79,-47.88],["Belo Horizonte",-19.92,-43.94],["Recife",-8.05,-34.9],["Fortaleza",-3.73,-38.52],["Manaus",-3.12,-60.02],["Belém",-1.46,-48.49],["Porto Alegre",-30.03,-51.23],["Curitiba",-25.43,-49.27],
  ["Buenos Aires",-34.6,-58.38],["Santiago",-33.45,-70.67],["Lima",-12.05,-77.04],["Bogotá",4.71,-74.07],["Cidade do México",19.43,-99.13],["Nova York",40.71,-74.01],["Los Angeles",34.05,-118.24],["Toronto",43.65,-79.38],["Havana",23.11,-82.37],
  ["Lisboa",38.72,-9.14],["Madri",40.42,-3.7],["Paris",48.85,2.35],["Londres",51.51,-0.13],["Berlim",52.52,13.4],["Roma",41.9,12.5],["Kiev",50.45,30.52],["Moscou",55.76,37.62],
  ["Cairo",30.04,31.24],["Lagos",6.52,3.37],["Nairóbi",-1.29,36.82],["Joanesburgo",-26.2,28.05],["Dubai",25.2,55.27],["Teerã",35.69,51.42],["Nova Déli",28.61,77.21],["Pequim",39.9,116.4],["Xangai",31.23,121.47],["Tóquio",35.68,139.69],["Seul",37.57,126.98],["Jacarta",-6.21,106.85],["Sydney",-33.87,151.21],
] as const;


// Hierarquia exata por altura da câmera: longe continentes, médio países, perto cidades.
function aplicarNivelTexto(viewer: Cesium.Viewer, manchas?: Cesium.ImageryLayer | null) {
  const h = viewer.camera.positionCartographic.height;
  viewer.entities.values.forEach((e) => {
    if (e.id.startsWith("continente:")) e.show = h > 17_000_000;
    else if (e.id.startsWith("pais:")) e.show = h > 11_000_000 && h <= 17_000_000;
    else if (e.id.startsWith("cidade:")) e.show = h <= 11_000_000;
  });
  if (manchas) manchas.show = h > 8_500_000; // zoom de rua: satélite limpo
}

const CesiumGlobeCanvas = forwardRef<CesiumGlobeHandle, Props>(function CesiumGlobeCanvas(props, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const cesiumRef = useRef<CesiumLibrary | null>(null);
  const pendingViewRef = useRef<{ view: { lat: number; lng: number; altitude: number }; duration: number } | null>(null);
  const [cesiumReady, setCesiumReady] = useState(false);
  const [gradeFina, setGradeFina] = useState<PontoFino[]>([]);
  useEffect(() => {
    let ativo = true;
    buscarGradeFina().then((pontos) => { if (ativo) setGradeFina(pontos); }).catch(() => undefined);
    return () => { ativo = false; };
  }, []);
  const [tempCidades, setTempCidades] = useState<Record<string, number>>({});
  useEffect(() => {
    let vivo = true;
    try {
      const salvo = JSON.parse(localStorage.getItem("rua-temp-cidades-v1") ?? "null");
      if (salvo?.temps && Date.now() - salvo.ts < 3600000) { setTempCidades(salvo.temps); return; }
    } catch { /* busca */ }
    const params = new URLSearchParams({ latitude: CIDADES.map((c) => c[1]).join(","), longitude: CIDADES.map((c) => c[2]).join(","), current: "temperature_2m", timezone: "GMT", cell_selection: "nearest" });
    fetch(`https://api.open-meteo.com/v1/gfs?${params}`).then((r) => r.json()).then((d) => {
      if (!vivo || !Array.isArray(d)) return;
      const temps: Record<string, number> = {};
      d.forEach((item: any, i: number) => { if (Number.isFinite(item?.current?.temperature_2m)) temps[CIDADES[i][0]] = item.current.temperature_2m; });
      setTempCidades(temps);
      try { localStorage.setItem("rua-temp-cidades-v1", JSON.stringify({ ts: Date.now(), temps })); } catch { /* ok */ }
    }).catch(() => undefined);
    return () => { vivo = false; };
  }, []);
  const [globoErro, setGloboErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const propsRef = useRef(props);
  const assinaturaRef = useRef("");
  const manchasLayerRef = useRef<Cesium.ImageryLayer | null>(null);
  propsRef.current = props;

  useImperativeHandle(ref, () => ({
    pointOfView(view, duration = 0) {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (!viewer || !Cesium || viewer.isDestroyed()) {
        pendingViewRef.current = { view, duration };
        return;
      }
      const destination = Cesium.Cartesian3.fromDegrees(view.lng, view.lat, (1 + view.altitude) * EARTH_RADIUS_METERS);
      const orientation = { heading: 0, pitch: -Math.PI / 2, roll: 0 };
      if (duration > 0) viewer.camera.flyTo({ destination, orientation, duration: duration / 1000 });
      else viewer.camera.setView({ destination, orientation });
    },
  }), []);

  useEffect(() => {
    let viewer: Cesium.Viewer | null = null;
    let clickHandler: Cesium.ScreenSpaceEventHandler | null = null;
    let removeMoveEnd: (() => void) | null = null;
    let cancelled = false;
    void loadCesium().then((Cesium) => {
      if (cancelled || !containerRef.current) return;
      cesiumRef.current = Cesium;
      viewer = new Cesium.Viewer(containerRef.current, {
        animation: false,
        baseLayer: false,
        baseLayerPicker: false,
        fullscreenButton: false,
        geocoder: false,
        homeButton: false,
        infoBox: false,
        navigationHelpButton: false,
        sceneModePicker: false,
        selectionIndicator: false,
        timeline: false,
        scene3DOnly: true,
        showRenderLoopErrors: false,
        requestRenderMode: false,
      });
      viewerRef.current = viewer;
      viewer.scene.renderError.addEventListener(() => { if (!cancelled) setGloboErro(true); });
      viewer.scene.backgroundColor = Cesium.Color.fromCssColorString("#050d13");
      // Oceano visível mesmo se TODOS os tiles falharem: esfera nunca preta.
      viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString("#164e73");
      viewer.scene.globe.enableLighting = false; // basemap visível em qualquer horário (lighting apagava o lado noturno)
      // Atmosfera/brilho ciano estilo prévia (sem overlay 2D, sincronizado à câmera)
      // Atmosfera desligada: apagava o planeta (Jon 31/12 "globo não aparece").
      if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = false;
      viewer.scene.globe.showGroundAtmosphere = false;
      viewer.scene.backgroundColor = Cesium.Color.fromCssColorString("#030d1f");
      viewer.scene.fog.enabled = false;
      viewer.scene.globe.maximumScreenSpaceError = 1.5;
      viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 2);
      viewer.scene.postProcessStages.fxaa.enabled = false; // FXAA quebrava os tiles de imagem (planeta preto)
      // Self-healing do globo: watchdog de FPS — se travar/piscar, baixa qualidade sozinho e registra.
      let frames = 0; let inicioJanela = performance.now(); let degradou = false;
      viewer.scene.postRender.addEventListener(() => {
        frames++;
        const agoraMs = performance.now();
        if (agoraMs - inicioJanela >= 4000) {
          const fps = frames * 1000 / (agoraMs - inicioJanela);
          frames = 0; inicioJanela = agoraMs;
          if (!degradou && fps > 0 && fps < 12 && viewer && !viewer.isDestroyed()) {
            degradou = true;
            viewer.resolutionScale = Math.min(viewer.resolutionScale, 1.25);
            viewer.scene.postProcessStages.fxaa.enabled = false;
            aprenderErro(`globo-fps-baixo ${fps.toFixed(0)} → qualidade reduzida (self-healing)`);
          }
        }
      });
      if (viewer.scene.skyBox) viewer.scene.skyBox.show = false;
      if (viewer.scene.sun) viewer.scene.sun.show = false;
      if (viewer.scene.moon) viewer.scene.moon.show = false;

      // Basemap OpenStreetMap (tiles abertos, com crédito) — mais confiável que
      // o serviço de imagens neste ambiente; Esri fica como referência histórica.
      // Continentes locais (NaturalEarthII do próprio Cesium): o globo nunca
      // fica uma esfera azul vazia, mesmo sem internet pros tiles externos.
      const adicionarSatelite = () => {
        if (cancelled || !viewer || viewer.isDestroyed()) return;
        try {
          const provedor = new Cesium.UrlTemplateImageryProvider({
            url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            credit: "Esri, Maxar, Earthstar Geographics", maximumLevel: 17,
          });
          const satelite = viewer.imageryLayers.addImageryProvider(provedor);
          satelite.brightness = 1.06; satelite.contrast = 1.08; satelite.saturation = 1.18;
          let errosTile = 0;
          (provedor as any).errorEvent?.addEventListener?.(() => {
            // Tile falhando em sequência: esconde o satélite e a base local aparece.
            if (++errosTile >= 6 && satelite.show) { satelite.show = false; aprenderErro("globo-tile-satelite-falhou → base local (self-healing)"); }
          });
        } catch {}
      };
      void Cesium.TileMapServiceImageryProvider.fromUrl(
        "/cesium/Assets/Textures/NaturalEarthII",
      ).then((provider) => {
        if (!cancelled && viewer && !viewer.isDestroyed()) {
          const base = viewer.imageryLayers.addImageryProvider(provider);
          base.brightness = 1.25; base.contrast = 1.18; base.saturation = 1.35; base.gamma = 1.05;
          adicionarSatelite();
        }
      }).catch(() => { aprenderErro("globo-base-local-falhou → só satélite"); adicionarSatelite(); });
      // iOS: canvas criado fora da tela pode nascer com tamanho errado.
      // Ao entrar na tela / girar o aparelho, força resize + render.
      const observador = new IntersectionObserver(() => {
        if (viewer && !viewer.isDestroyed()) { viewer.resize(); viewer.scene.requestRender(); }
      }, { threshold: 0.05 });
      if (containerRef.current) observador.observe(containerRef.current);
      const aoGirar = () => { if (viewer && !viewer.isDestroyed()) viewer.resize(); };
      window.addEventListener("orientationchange", aoGirar);
      (viewer as any).__ruaLimpar = () => { observador.disconnect(); window.removeEventListener("orientationchange", aoGirar); };
      // Sem camada OSM: tiles brancos cortavam o globo e dessincronizavam a leitura. NaturalEarthII local é a base.
      const osm = viewer.imageryLayers.addImageryProvider(new Cesium.UrlTemplateImageryProvider({ url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", credit: "© OpenStreetMap contributors", maximumLevel: 18 }));
      osm.alpha = 0.92; osm.show = false;
      viewer.camera.moveEnd.addEventListener(() => { if (viewer && !viewer.isDestroyed()) osm.show = viewer.camera.positionCartographic.height < 2_500_000; });
      const initial = propsRef.current;
      viewer.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(initial.initialFocus.lng, initial.initialFocus.lat, (1 + initial.initialAltitude) * EARTH_RADIUS_METERS),
        orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 },
      });
      const cameraController = viewer.scene.screenSpaceCameraController;
      cameraController.enableRotate = true;
      cameraController.enableTranslate = true;
      cameraController.enableTilt = true;
      cameraController.enableLook = false;
      cameraController.enableZoom = true;
      cameraController.enableCollisionDetection = true;
      cameraController.minimumZoomDistance = 180_000;
      cameraController.maximumZoomDistance = 28_000_000;
      const sens = Math.max(0.5, Math.min(2, propsRef.current.sensibilidade ?? 1));
      cameraController.inertiaSpin = Math.min(0.95, 0.82 * sens);
      cameraController.inertiaTranslate = Math.min(0.95, 0.8 * sens);
      cameraController.inertiaZoom = Math.min(0.95, 0.78 * sens);
      cameraController.zoomFactor = 2 * sens;
      cameraController.rotateEventTypes = [Cesium.CameraEventType.LEFT_DRAG];
      cameraController.tiltEventTypes = [Cesium.CameraEventType.PINCH, Cesium.CameraEventType.RIGHT_DRAG, { eventType: Cesium.CameraEventType.LEFT_DRAG, modifier: Cesium.KeyboardEventModifier.CTRL }];
      cameraController.translateEventTypes = [Cesium.CameraEventType.LEFT_DRAG];
      viewer.canvas.style.touchAction = "none"; // Safari iOS: gesto fica no globo, página não rola junto
      viewer.canvas.style.overscrollBehavior = "contain";
      (viewer.canvas.style as CSSStyleDeclaration & { webkitTapHighlightColor?: string }).webkitTapHighlightColor = "transparent";
      cameraController.zoomEventTypes = [
        Cesium.CameraEventType.WHEEL,
        Cesium.CameraEventType.PINCH,
        Cesium.CameraEventType.RIGHT_DRAG,
      ];
      const pendingView = pendingViewRef.current;
      if (pendingView) {
        pendingViewRef.current = null;
        const destination = Cesium.Cartesian3.fromDegrees(
          pendingView.view.lng,
          pendingView.view.lat,
          (1 + pendingView.view.altitude) * EARTH_RADIUS_METERS,
        );
        const orientation = { heading: 0, pitch: -Math.PI / 2, roll: 0 };
        if (pendingView.duration > 0) {
          viewer.camera.flyTo({ destination, orientation, duration: pendingView.duration / 1000 });
        } else {
          viewer.camera.setView({ destination, orientation });
        }
      }

      clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      let toqueInicio: { x: number; y: number; t: number } | null = null;
      clickHandler.setInputAction((m: Cesium.ScreenSpaceEventHandler.PositionedEvent) => { toqueInicio = { x: m.position.x, y: m.position.y, t: Date.now() }; }, Cesium.ScreenSpaceEventType.LEFT_DOWN);
      clickHandler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
        if (!viewer) return;
        // Tap de verdade (iPhone): arrastou >12px ou segurou >500ms = giro, não clique
        if (toqueInicio && (Math.hypot(movement.position.x - toqueInicio.x, movement.position.y - toqueInicio.y) > 12 || Date.now() - toqueInicio.t > 500)) return;
        const picked = viewer.scene.pick(movement.position);
        const entity = picked?.id instanceof Cesium.Entity ? picked.id : undefined;
        const entityId = entity?.id ?? "";
        const current = propsRef.current;
        if (entityId.startsWith("country:")) {
          const country = current.vulnerabilityCountries.find((item) => item.iso3 === entityId.slice(8));
          if (country) current.onCountryClick(country);
          return;
        }
        if (entityId.startsWith("feed:")) {
          const marker = (current.feedMarkers ?? []).find((item) => item.id === entityId.slice(5));
          if (marker) current.onFeedClick?.(marker);
          return;
        }
        if (entityId.startsWith("hazard:")) {
          const event = current.hazards?.events.find((item) => item.id === entityId.slice(7));
          if (event) current.onHazardClick(event);
          return;
        }
        if (entityId.startsWith("weather:")) {
          const point = current.weatherPoints[Number(entityId.slice(8))];
          if (point) current.onPointClick(point);
          return;
        }
        const cartesian = viewer.camera.pickEllipsoid(movement.position, viewer.scene.globe.ellipsoid);
        if (!cartesian) return;
        const coordinate = Cesium.Cartographic.fromCartesian(cartesian);
        current.onGlobeClick(Cesium.Math.toDegrees(coordinate.latitude), Cesium.Math.toDegrees(coordinate.longitude));
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

      removeMoveEnd = viewer.camera.moveEnd.addEventListener(() => {
        if (!viewer) return;
        const current = propsRef.current;
        const center = new Cesium.Cartesian2(viewer.canvas.clientWidth / 2, viewer.canvas.clientHeight / 2);
        const cartesian = viewer.camera.pickEllipsoid(center, viewer.scene.globe.ellipsoid);
        if (!cartesian) return;
        const coordinate = Cesium.Cartographic.fromCartesian(cartesian);
        current.onZoom({
          lat: Cesium.Math.toDegrees(coordinate.latitude),
          lng: Cesium.Math.toDegrees(coordinate.longitude),
          altitude: Math.max(0.06, viewer.camera.positionCartographic.height / EARTH_RADIUS_METERS - 1),
        });
      });
      (viewer.camera as any).changedEventPercentage = 0.02;
      viewer.camera.changed.addEventListener(() => { if (viewer && !viewer.isDestroyed()) aplicarNivelTexto(viewer, manchasLayerRef.current); });
      setCesiumReady(true);
    }).catch((error: unknown) => {
      console.error("Falha ao inicializar Cesium:", error);
      if (!cancelled) setGloboErro(true);
    });

    return () => {
      cancelled = true;
      (viewer as any)?.__ruaLimpar?.();
      removeMoveEnd?.();
      clickHandler?.destroy();
      if (viewer && !viewer.isDestroyed()) viewer.destroy();
      viewerRef.current = null;
      cesiumRef.current = null;
    };
  }, [tentativa]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!viewer || !Cesium || viewer.isDestroyed()) return;
    // Anti-flicker (Jon 30/12: globo piscando): relógio/telemetria re-renderiza o pai a cada 1s;
    // se os dados do globo não mudaram, NÃO reconstruir entidades (removeAll = piscar).
    const assinatura = JSON.stringify([cesiumReady, gradeFina.length, gradeFina[0]?.temperatureC, props.weatherLayer, props.weatherPoints.length, props.weatherPoints[0]?.temperatureC, props.windArcs.length, props.windArcs[0]?.speed, props.hazards?.events.length, props.hazards?.updatedAt, props.posts.length, props.feedMarkers?.length, props.feedMarkers?.[0]?.id, props.eventsEnabled, props.vulnerabilityLayer, props.vulnerabilityCountries.length, props.mostrarTemperatura, props.mostrarGuerra, props.mostrarLocais, Object.keys(tempCidades).length]);
    if (assinatura === assinaturaRef.current && viewer.entities.values.length > 0) return;
    assinaturaRef.current = assinatura;
    viewer.entities.suspendEvents();
    viewer.entities.removeAll();
    // Texto hierárquico clean por zoom (camada Locais liga/desliga)
    if (props.mostrarLocais !== false) CONTINENTES.forEach((c) => viewer.entities.add({ id: `continente:${c.nome}`,
      position: Cesium.Cartesian3.fromDegrees(c.lng, c.lat, 40_000),
      label: { text: c.nome, font: "600 15px Rajdhani, Inter, sans-serif", fillColor: Cesium.Color.WHITE.withAlpha(0.92), outlineColor: Cesium.Color.BLACK.withAlpha(0.85), outlineWidth: 4, style: Cesium.LabelStyle.FILL_AND_OUTLINE, eyeOffset: new Cesium.Cartesian3(0, 0, -600_000) },
    }));
    if (props.mostrarLocais !== false) PAISES.forEach(([nome, lat, lng]) => viewer.entities.add({ id: `pais:${nome}`,
      position: Cesium.Cartesian3.fromDegrees(lng, lat, 35_000),
      label: { text: nome, font: "600 13px Rajdhani, Inter, sans-serif", fillColor: Cesium.Color.WHITE.withAlpha(0.95), outlineColor: Cesium.Color.BLACK.withAlpha(0.85), outlineWidth: 4, style: Cesium.LabelStyle.FILL_AND_OUTLINE, eyeOffset: new Cesium.Cartesian3(0, 0, -600_000) },
    }));
    if (props.mostrarLocais !== false) CIDADES.forEach(([nome, lat, lng]) => viewer.entities.add({ id: `cidade:${nome}`,
      position: Cesium.Cartesian3.fromDegrees(lng, lat, 25_000),
      point: { pixelSize: nome === "Souto Soares" ? 7 : 5, color: Cesium.Color.WHITE, outlineColor: Cesium.Color.fromCssColorString("#0891b2"), outlineWidth: 2 },
      label: { text: tempCidades[nome] != null && props.mostrarTemperatura !== false ? `${nome} ${tempCidades[nome].toFixed(1)}°C` : nome, font: nome === "Souto Soares" ? "bold 13px Rajdhani, Inter, sans-serif" : "600 12px Rajdhani, Inter, sans-serif", fillColor: Cesium.Color.WHITE, outlineColor: Cesium.Color.BLACK.withAlpha(0.9), outlineWidth: 4, style: Cesium.LabelStyle.FILL_AND_OUTLINE, eyeOffset: new Cesium.Cartesian3(0, 0, -400_000), pixelOffset: new Cesium.Cartesian2(0, -14) },
    }));

    if (manchasLayerRef.current) { viewer.imageryLayers.remove(manchasLayerRef.current, true); manchasLayerRef.current = null; }
    if ((props.weatherLayer === "heat" || props.weatherLayer === "cold") && props.mostrarTemperatura !== false) {
      // Manchas suaves/orgânicas: textura interpolada da grade fina 10°
      // (fallback grade 15° do servidor), material Cesium sincronizado.
      const fonte: PontoFino[] = gradeFina.length ? gradeFina : props.weatherPoints;
      const textura = texturaTemperatura(fonte);
      // Manchas como CAMADA DE IMAGEM, não retângulo: o retângulo global
      // renderizava preto e cobria o planeta (Jon 31/12 "globo não aparece").
      if (textura) {
        void Cesium.SingleTileImageryProvider.fromUrl(textura.toDataURL("image/png"), {
          rectangle: Cesium.Rectangle.fromDegrees(-180, -90, 180, 90),
        }).then((provider) => {
          if (viewer.isDestroyed()) return;
          const camada = viewer.imageryLayers.addImageryProvider(provider);
          camada.alpha = 0.62;
          manchasLayerRef.current = camada;
          aplicarNivelTexto(viewer, camada);
        }).catch(() => undefined);
      }
      // Picos exatos (°C real do ponto da grade), espaçados pra não poluir
      const ordenados = [...fonte].sort((a, b) => props.weatherLayer === "heat" ? b.temperatureC - a.temperatureC : a.temperatureC - b.temperatureC);
      const picos: PontoFino[] = [];
      for (const pt of ordenados) {
        if (picos.every((e) => Math.abs(e.latitude - pt.latitude) + Math.abs(e.longitude - pt.longitude) >= 28)) picos.push(pt);
        if (picos.length >= 6) break;
      }
      picos.forEach((pt) => {
        const [r, g, b] = corTemperatura(pt.temperatureC);
        viewer.entities.add({
          position: Cesium.Cartesian3.fromDegrees(pt.longitude, pt.latitude, 30_000),
          point: { pixelSize: 11, color: Cesium.Color.WHITE, outlineColor: new Cesium.Color(r / 255, g / 255, b / 255, 1), outlineWidth: 3 },
          label: { text: `${pt.temperatureC.toFixed(1)}°C`, font: "bold 12px Inter, sans-serif", fillColor: Cesium.Color.WHITE, outlineColor: Cesium.Color.BLACK, outlineWidth: 3, style: Cesium.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new Cesium.Cartesian2(0, -18), distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 9_500_000) },
        });
      });
    } else {
      props.weatherPoints.forEach((point, index) => {
        const cor = Cesium.Color.fromCssColorString(weatherColor(point, props.weatherLayer));
        viewer.entities.add({
          id: `weather:${index}`,
          position: Cesium.Cartesian3.fromDegrees(point.longitude, point.latitude, 8_000),
          point: { pixelSize: 7, color: cor.withAlpha(0.85), outlineColor: Cesium.Color.WHITE.withAlpha(0.6), outlineWidth: 1 },
        });
      });
    }

    props.posts.forEach((post) => {
      if (post.lat == null || post.lng == null) return;
      const color = post.gravity === "critica" ? "#ef625e" : post.gravity === "alta" ? "#e1ad4b" : "#57c9cb";
      viewer.entities.add({
        id: `report:${post.id}`,
        name: post.title,
        position: Cesium.Cartesian3.fromDegrees(post.lng, post.lat, 7_000),
        point: { pixelSize: 9, color: Cesium.Color.fromCssColorString(color), outlineColor: Cesium.Color.WHITE, outlineWidth: 2 }, label: { text: `◆ ${post.title.slice(0, 28)}`, font: "600 11px Inter, sans-serif", fillColor: Cesium.Color.WHITE, outlineColor: Cesium.Color.BLACK, outlineWidth: 3, style: Cesium.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new Cesium.Cartesian2(0, -16), distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 1_200_000) },
      });
    });

    const FEED_ESTILO: Record<string, { cor: string; icone: string }> = {
      infraestrutura: { cor: "#fb923c", icone: "◆" }, desastres: { cor: "#ef4444", icone: "▲" },
      clima: { cor: "#22d3ee", icone: "●" }, politica: { cor: "#a78bfa", icone: "■" },
      comunidade: { cor: "#4ade80", icone: "⬢" }, noticias: { cor: "#facc15", icone: "✦" }, mundo: { cor: "#f59e0b", icone: "✚" },
    };
    (props.feedMarkers ?? []).forEach((m) => {
      const estilo = FEED_ESTILO[m.categoria] ?? FEED_ESTILO.noticias;
      viewer.entities.add({
        id: `feed:${m.id}`, name: m.titulo,
        position: Cesium.Cartesian3.fromDegrees(m.lng, m.lat, 22_000),
        point: { pixelSize: 11, color: Cesium.Color.fromCssColorString(estilo.cor), outlineColor: Cesium.Color.WHITE, outlineWidth: 2 },
        label: { text: estilo.icone, font: "13px Inter, sans-serif", pixelOffset: new Cesium.Cartesian2(0, -16), distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 14_000_000) },
      });
    });

    [...props.windArcs].sort((a, b) => b.speed - a.speed).slice(0, 3).forEach((arc) => {
      viewer.entities.add({ position: Cesium.Cartesian3.fromDegrees(arc.startLng, arc.startLat, 26_000), label: { text: `≋ ${arc.speed.toFixed(0)} km/h`, font: "bold 10px Inter, sans-serif", fillColor: Cesium.Color.fromCssColorString("#a5f3fc"), outlineColor: Cesium.Color.BLACK, outlineWidth: 3, style: Cesium.LabelStyle.FILL_AND_OUTLINE, distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 6_000_000) } });
    });
    props.windArcs.forEach((arc) => {
      const color = arc.speed >= 55 ? Cesium.Color.fromCssColorString("#edae68") : Cesium.Color.fromCssColorString("#63d4e5");
      viewer.entities.add({
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArray([arc.startLng, arc.startLat, arc.endLng, arc.endLat]),
          width: 2,
          arcType: Cesium.ArcType.GEODESIC,
          material: new Cesium.PolylineArrowMaterialProperty(color),
        },
      });
    });

    // ENSO animado vive em DataSource próprio (efeito abaixo) — fora do rebuild
    // de entidades, pra pulsar sem flicker e sem tocar em manchas/rótulos/feed.

    props.hazards?.cones.forEach((cone) => {
      const ring = cone.rings[0];
      if (!ring?.length) return;
      viewer.entities.add({
        name: cone.name,
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray(ring.flat()),
          material: Cesium.Color.fromCssColorString("#efbe78").withAlpha(0.13),
          outline: true,
          outlineColor: Cesium.Color.fromCssColorString("#f7d7a5").withAlpha(0.85),
          height: 20_000,
        },
      });
    });

    if (props.eventsEnabled) {
      props.hazards?.tracks.forEach((track) => {
        const positions = track.coordinates.flatMap(([lng, lat]) => [lng, lat]);
        if (positions.length < 4) return;
        viewer.entities.add({
          id: `track:${track.id}`,
          name: track.name,
          polyline: { positions: Cesium.Cartesian3.fromDegreesArray(positions), width: 2, material: Cesium.Color.fromCssColorString("#ffe0ae") },
        });
      });
      props.hazards?.events.forEach((event) => {
        const color = event.alertLevel === "Red" ? "#ed7662" : event.alertLevel === "Orange" ? "#e9ad64" : "#6e92c4";
        viewer.entities.add({
          id: `hazard:${event.id}`,
          name: `${event.name} · ${event.source}`,
          position: Cesium.Cartesian3.fromDegrees(event.longitude, event.latitude, 18_000),
          point: { pixelSize: event.kind === "cyclone" ? 14 : 11, color: Cesium.Color.fromCssColorString(color), outlineColor: Cesium.Color.WHITE, outlineWidth: 3 },
          label: { text: `${{ cyclone: "◎", earthquake: "◉", tsunami: "≋", flood: "▼", wildfire: "▲", drought: "○", volcano: "△" }[event.kind]}`, font: "13px Inter, sans-serif", pixelOffset: new Cesium.Cartesian2(0, -16), distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 14_000_000) },
        });
      });
    }

    // Zonas de conflito/tensão monitoradas (dados públicos, revisão manual)
    const zonasGuerra = [
      { nome: "Ucrânia · guerra ativa", lat: 48.4, lng: 31.2 }, { nome: "Gaza · conflito ativo", lat: 31.4, lng: 34.4 },
      { nome: "Sudão · guerra civil", lat: 15.6, lng: 32.5 }, { nome: "Mianmar · conflito interno", lat: 21.9, lng: 95.9 },
      { nome: "Estreito de Taiwan · tensão monitorada", lat: 24.5, lng: 119.5 }, { nome: "Mar do Sul da China · tensão monitorada", lat: 16.5, lng: 112.5 }, { nome: "Cuba · tensão monitorada", lat: 21.5, lng: -78.5 },
    ];
    if (props.mostrarGuerra !== false) zonasGuerra.forEach((z) => viewer.entities.add({
      id: `guerra:${z.nome}`, name: z.nome,
      position: Cesium.Cartesian3.fromDegrees(z.lng, z.lat, 30_000),
      point: { pixelSize: 19, color: Cesium.Color.fromCssColorString("#dc2626"), outlineColor: Cesium.Color.WHITE, outlineWidth: 3 },
      label: { text: `✕ ${z.nome.split(" ·")[0]}`, font: "bold 12px Inter, sans-serif", fillColor: Cesium.Color.WHITE, outlineColor: Cesium.Color.fromCssColorString("#7f1d1d"), outlineWidth: 4, style: Cesium.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new Cesium.Cartesian2(0, -22), distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 30_000_000) },
      ellipse: { semiMajorAxis: 650_000, semiMinorAxis: 650_000, height: 25_000, material: Cesium.Color.fromCssColorString("#dc2626").withAlpha(0.24), outline: true, outlineColor: Cesium.Color.fromCssColorString("#f87171") },
    }));
    const brics = [
      { nome: "BRICS · Brasil", lat: -15.8, lng: -47.9 }, { nome: "BRICS · Rússia", lat: 55.8, lng: 37.6 },
      { nome: "BRICS · Índia", lat: 28.6, lng: 77.2 }, { nome: "BRICS · China", lat: 39.9, lng: 116.4 },
      { nome: "BRICS · África do Sul", lat: -25.7, lng: 28.2 },
    ];
    if (props.mostrarGuerra !== false) brics.forEach((z) => viewer.entities.add({
      id: `brics:${z.nome}`, name: z.nome,
      position: Cesium.Cartesian3.fromDegrees(z.lng, z.lat, 30_000),
      point: { pixelSize: 10, color: Cesium.Color.fromCssColorString("#fbbf24"), outlineColor: Cesium.Color.WHITE, outlineWidth: 3 },
      label: { text: z.nome, font: "bold 11px Inter, sans-serif", fillColor: Cesium.Color.WHITE, outlineColor: Cesium.Color.fromCssColorString("#78350f"), outlineWidth: 4, style: Cesium.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new Cesium.Cartesian2(0, -18), distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 22_000_000) },
    }));
    if (props.vulnerabilityLayer) {
      props.vulnerabilityCountries.forEach((country) => {
        const metric = country[props.vulnerabilityLayer!];
        if (!metric) return;
        viewer.entities.add({
          id: `country:${country.iso3}`,
          name: `${country.name} · ${metric.value.toFixed(1)}% · ${metric.year}`,
          position: Cesium.Cartesian3.fromDegrees(country.longitude, country.latitude, 24_000),
          point: { pixelSize: 11, color: Cesium.Color.fromCssColorString(vulnerabilityColor(country, props.vulnerabilityLayer!)), outlineColor: Cesium.Color.WHITE, outlineWidth: 2 },
        });
      });
    }
    aplicarNivelTexto(viewer, manchasLayerRef.current);
    viewer.entities.resumeEvents();
  }, [cesiumReady, gradeFina, props.eventsEnabled, props.hazards, props.posts, props.vulnerabilityCountries, props.vulnerabilityLayer, props.weatherLayer, props.weatherPoints, props.windArcs, props.feedMarkers, props.mostrarTemperatura, props.mostrarGuerra, props.mostrarLocais, tempCidades]);

  // ── ENSO animado (estilo NASA, desenho próprio) ──────────────────────────
  // Faixa equatorial do Pacífico pulsante: El Niño laranja/amarelo/vermelho
  // (água quente empurrada pra leste), La Niña azul frio (ressurgência forte),
  // neutro teal discreto. Intensidade vem do ONI REAL (/api/enso, NOAA CPC
  // mensal); vento/ressurgência/partículas são esquema ilustrativo do
  // mecanismo, NÃO previsão nem dado ao vivo. DataSource separado +
  // CallbackProperty: anima sem reconstruir entidades (anti-flicker) e sem
  useEffect(() => { const v = viewerRef.current; if (!v || v.isDestroyed()) return; const c = v.scene.screenSpaceCameraController; const s = Math.max(0.5, Math.min(2, props.sensibilidade ?? 1)); c.inertiaSpin = Math.min(0.95, 0.82 * s); c.inertiaTranslate = Math.min(0.95, 0.8 * s); c.inertiaZoom = Math.min(0.95, 0.78 * s); c.zoomFactor = 2 * s; }, [props.sensibilidade]);
  // tocar em manchas, rótulos, toque ou feed. Reduzir movimento congela.
  const ensoDsRef = useRef<Cesium.CustomDataSource | null>(null);
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!cesiumReady || !viewer || !Cesium || viewer.isDestroyed()) return;
    if (ensoDsRef.current) { viewer.dataSources.remove(ensoDsRef.current, true); ensoDsRef.current = null; }
    if (!props.ensoEnabled || !props.ensoPhase) return;
    const fase = props.ensoPhase;
    const oni = props.ensoAnomalyC ?? (fase === "el_nino_signal" ? 1 : fase === "la_nina_signal" ? -1 : 0);
    const forca = Math.min(1, Math.abs(oni) / 2.5); // 0..1 pela magnitude do ONI
    const parado = props.reduzirMovimento || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    const tempo = () => (parado ? 0 : (performance.now() - t0) / 1000);
    const ds = new Cesium.CustomDataSource("enso-animado");
    ensoDsRef.current = ds;
    void viewer.dataSources.add(ds);
    const cb = (fn: () => unknown) => new Cesium.CallbackProperty(fn as never, false);
    // Cor da faixa por longitude: leste (perto da América do Sul) mais quente
    // no El Niño; La Niña fria em toda a faixa, mais intensa no leste.
    const corFaixa = (lngCentro: number, pulso: number) => {
      const leste = (lngCentro + 180) / 105; // 0 oeste → 1 leste (-75°)
      if (fase === "el_nino_signal") {
        const quente = Math.min(1, leste * (0.45 + forca * 0.75));
        const r = 255, g = Math.round(215 - quente * 175), b = Math.round(60 - quente * 45);
        return new Cesium.Color(r / 255, g / 255, b / 255, 0.22 + forca * 0.3 + pulso * 0.12);
      }
      if (fase === "la_nina_signal") {
        const frio = Math.min(1, 0.35 + leste * (0.3 + forca * 0.55));
        return new Cesium.Color(0.1, 0.45 - frio * 0.2, 0.95, 0.2 + forca * 0.28 + pulso * 0.1);
      }
      return new Cesium.Color(0.25, 0.75, 0.7, 0.08 + pulso * 0.03);
    };
    // 14 segmentos da faixa equatorial (-180° a -75°, lat -6°..6°), pulso viajando
    for (let i = 0; i < 14; i++) {
      const lng0 = -180 + i * 7.5, lng1 = lng0 + 7.5, centro = lng0 + 3.75;
      ds.entities.add({
        id: `enso-faixa:${i}`,
        polygon: {
          hierarchy: Cesium.Cartesian3.fromDegreesArray([lng0, -6, lng1, -6, lng1, 6, lng0, 6]),
          material: new Cesium.ColorMaterialProperty(cb(() => corFaixa(centro, 0.5 + 0.5 * Math.sin(tempo() * 1.6 - i * 0.55)))),
          height: 14_000,
        },
      });
    }
    // Contorno da região Niño 3.4 oficial (170°W–120°W, 5°N–5°S)
    ds.entities.add({
      id: "enso-nino34",
      polyline: {
        positions: Cesium.Cartesian3.fromDegreesArray([-170, -5, -120, -5, -120, 5, -170, 5, -170, -5]),
        width: 2, arcType: Cesium.ArcType.GEODESIC,
        material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.WHITE.withAlpha(0.75), dashLength: 14 }),
      },
      position: Cesium.Cartesian3.fromDegrees(-145, 8.5, 30_000),
      label: {
        text: `Niño 3.4 · ONI ${oni >= 0 ? "+" : ""}${oni.toFixed(2)}°C`,
        font: "bold 12px Inter, sans-serif", fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK, outlineWidth: 4, style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 16_000_000),
      },
    });
    // Vento empurrando a água: setas deslizando. El Niño = alísios fracos,
    // fluxo pra leste; La Niña = alísios fortes pra oeste; neutro oeste lento.
    const dirVento = fase === "el_nino_signal" ? 1 : -1;
    const velVento = fase === "neutral" ? 2.2 : 2.2 + forca * 3.4;
    [-3.5, 0, 3.5].forEach((lat, fila) => {
      for (let k = 0; k < 4; k++) {
        const base = -172 + k * 24 + fila * 7;
        ds.entities.add({
          id: `enso-vento:${fila}:${k}`,
          polyline: {
            positions: cb(() => {
              const deslize = ((tempo() * velVento) % 24 + 24) % 24;
              const lng = base + dirVento * deslize;
              // fromDegreesArrayHeights: o 3º arg de fromDegreesArray é "result",
              // passar altura ali corrompia a cena e o planeta sumia (31/12).
              return Cesium.Cartesian3.fromDegreesArrayHeights([lng, lat, 40_000, lng + dirVento * 7, lat, 40_000]);
            }) as never,
            width: 3, arcType: Cesium.ArcType.GEODESIC,
            material: new Cesium.PolylineArrowMaterialProperty(
              Cesium.Color.fromCssColorString(fase === "el_nino_signal" ? "#ffd166" : "#a5f3fc").withAlpha(0.85)),
          },
        });
      }
    });
    // Frio subindo (ressurgência) perto da costa da América do Sul: pontos
    // azuis subindo e pulsando — forte na La Niña, fraco no El Niño.
    const forcaRessurgencia = fase === "la_nina_signal" ? 0.5 + forca * 0.5 : fase === "neutral" ? 0.45 : 0.18;
    for (let i = 0; i < 16; i++) {
      const lng = -88 + (i % 4) * 3.2, lat = -4.5 + Math.floor(i / 4) * 3, faseI = i * 0.9;
      ds.entities.add({
        id: `enso-ressurgencia:${i}`,
        position: cb(() => Cesium.Cartesian3.fromDegrees(lng, lat, 20_000 + (parado ? 60_000 : ((tempo() * 45_000 + faseI * 30_000) % 160_000)))) as never,
        point: {
          pixelSize: cb(() => 5 + 4 * forcaRessurgencia * (0.5 + 0.5 * Math.sin(tempo() * 2.4 + faseI))) as never,
          color: cb(() => new Cesium.Color(0.35, 0.75, 1, (0.35 + 0.55 * forcaRessurgencia) * (0.6 + 0.4 * Math.sin(tempo() * 2.4 + faseI)))) as never,
          outlineColor: Cesium.Color.WHITE.withAlpha(0.7), outlineWidth: 1,
        },
      });
    }
    // Partículas douradas / atmosfera viva sobre a faixa, derivando com o vento
    let semente = 42;
    const aleatorio = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };
    for (let i = 0; i < 54; i++) {
      const lngBase = -178 + aleatorio() * 100, lat = -7 + aleatorio() * 14;
      const alt = 90_000 + aleatorio() * 220_000, faseI = aleatorio() * Math.PI * 2, vel = 1.2 + aleatorio() * 2.2;
      ds.entities.add({
        id: `enso-particula:${i}`,
        position: cb(() => {
          const deriva = ((tempo() * vel * dirVento) % 100 + 100) % 100;
          const lng = -178 + ((lngBase + 178 + deriva) % 100);
          return Cesium.Cartesian3.fromDegrees(lng, lat + Math.sin(tempo() * 0.7 + faseI) * 0.6, alt);
        }) as never,
        point: {
          pixelSize: cb(() => 2.5 + 2 * (0.5 + 0.5 * Math.sin(tempo() * 3 + faseI))) as never,
          color: cb(() => Cesium.Color.fromCssColorString(fase === "la_nina_signal" ? "#bae6fd" : "#fbbf24")
            .withAlpha(0.35 + 0.5 * (0.5 + 0.5 * Math.sin(tempo() * 3 + faseI)))) as never,
        },
      });
    }
    return () => {
      if (!viewer.isDestroyed() && ensoDsRef.current === ds) {
        viewer.dataSources.remove(ds, true);
        ensoDsRef.current = null;
      }
    };
  }, [cesiumReady, props.ensoEnabled, props.ensoPhase, props.ensoAnomalyC, props.reduzirMovimento]);


  // ── Animação dos desastres no local exato (Jon 31/12) ───────────────────
  // Cada evento REAL (GDACS/USGS/NHC) ganha animação ilustrativa do tipo:
  // ciclone espiral girando, terremoto ondas sísmicas, tsunami onda avançando,
  // enchente água subindo, incêndio chamas/fumaça, vulcão erupção, seca sol.
  // NÃO é imagem ao vivo. DataSource próprio + CallbackProperty (anti-flicker,
  // igual ENSO). Teto de 36 eventos mais graves animados p/ iPhone leve;
  // os demais seguem com marcador estático. Reduzir movimento congela.
  const desastreDsRef = useRef<Cesium.CustomDataSource | null>(null);
  const hazardsAnimSig = props.eventsEnabled && props.animacaoDesastres !== false
    ? [...(props.hazards?.events ?? [])].sort((a, b) => ({ Red: 0, Orange: 1, Yellow: 2, Green: 3 }[a.alertLevel] - { Red: 0, Orange: 1, Yellow: 2, Green: 3 }[b.alertLevel]) || +new Date(b.observedAt) - +new Date(a.observedAt)).slice(0, 36).map((e) => `${e.id}:${e.kind}:${e.latitude.toFixed(2)},${e.longitude.toFixed(2)}:${e.alertLevel}`).join("|")
    : "";
  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = cesiumRef.current;
    if (!cesiumReady || !viewer || !Cesium || viewer.isDestroyed()) return;
    if (desastreDsRef.current) { viewer.dataSources.remove(desastreDsRef.current, true); desastreDsRef.current = null; }
    if (!hazardsAnimSig) return;
    const eventos = [...(props.hazards?.events ?? [])]
      .sort((a, b) => ({ Red: 0, Orange: 1, Yellow: 2, Green: 3 }[a.alertLevel] - { Red: 0, Orange: 1, Yellow: 2, Green: 3 }[b.alertLevel]) || +new Date(b.observedAt) - +new Date(a.observedAt))
      .slice(0, 36);
    const parado = props.reduzirMovimento || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    const tempo = () => (parado ? 2.2 : (performance.now() - t0) / 1000);
    const ds = new Cesium.CustomDataSource("desastres-animados");
    desastreDsRef.current = ds;
    void viewer.dataSources.add(ds);
    const cb = (fn: () => unknown) => new Cesium.CallbackProperty(fn as never, false);
    const dist = new Cesium.DistanceDisplayCondition(0, 18_000_000);
    // desloca lat/lng por km (leste, norte) — aproximação local suficiente
    const desloca = (lat: number, lng: number, lesteKm: number, norteKm: number): [number, number] => [
      lat + norteKm / 111.32,
      lng + lesteKm / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180))),
    ];
    const cor = (hex: string, alfa: number) => Cesium.Color.fromCssColorString(hex).withAlpha(Math.max(0, Math.min(1, alfa)));

    eventos.forEach((ev, idx) => {
      const lat = ev.latitude, lng = ev.longitude;
      const escala = ({ Red: 1.35, Orange: 1.1, Yellow: 0.85, Green: 0.65 } as const)[ev.alertLevel];
      const fase = idx * 1.37;
      const id = (sufixo: string) => `desastre-anim:${ev.id}:${sufixo}`;
      // anel expansivo genérico (terremoto/tsunami/enchente/seca)
      const anel = (n: number, raioMaxKm: number, hex: string, periodo: number, altura = 30_000) => {
        // Círculo em polyline (não ellipse com eixo em callback: quebrava a cena)
        for (let i = 0; i < n; i++) {
          const defasagem = i / n;
          ds.entities.add({
            id: id(`anel${i}`),
            polyline: {
              positions: cb(() => {
                const ciclo = (tempo() / periodo + defasagem + fase) % 1;
                const raio = Math.max(18, ciclo * raioMaxKm * escala);
                const pts: number[] = [];
                for (let k = 0; k <= 36; k++) {
                  const a = (k / 36) * Math.PI * 2;
                  const [la, ln] = desloca(lat, lng, Math.cos(a) * raio, Math.sin(a) * raio);
                  pts.push(ln, la, altura);
                }
                return Cesium.Cartesian3.fromDegreesArrayHeights(pts);
              }) as never,
              width: 4, arcType: Cesium.ArcType.GEODESIC,
              material: new Cesium.PolylineGlowMaterialProperty({
                color: cor(hex, 0.85), glowPower: 0.2 }),
            },
          });
        }
      };
      const particulas = (n: number, hex: string, sobeM: number, raioKm: number, tamanho: number, derivaKm = 0, sufixo = "p") => {
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2 + fase, f = (i * 0.618) % 1;
          ds.entities.add({
            id: id(`${sufixo}${i}`),
            position: cb(() => {
              const ciclo = (tempo() * 0.45 + f) % 1;
              const [la, ln] = desloca(lat, lng, Math.cos(ang) * raioKm * escala * ciclo + derivaKm * ciclo, Math.sin(ang) * raioKm * escala * ciclo);
              return Cesium.Cartesian3.fromDegrees(ln, la, 25_000 + ciclo * sobeM);
            }) as never,
            point: {
              pixelSize: cb(() => tamanho * (0.6 + 0.7 * (1 - ((tempo() * 0.45 + f) % 1)))) as never,
              color: cb(() => cor(hex, 0.85 * (1 - ((tempo() * 0.45 + f) % 1)))) as never,
            },
          });
        }
      };

      if (ev.kind === "cyclone") {
        // Espiral girando: 3 braços curvos + olho + anel de nuvens
        for (let braco = 0; braco < 3; braco++) {
          ds.entities.add({
            id: id(`espiral${braco}`),
            polyline: {
              positions: cb(() => {
                const giro = tempo() * 1.15 + braco * ((Math.PI * 2) / 3) + fase;
                const pts: number[] = [];
                for (let k = 0; k <= 14; k++) {
                  const r = 28 + k * 26 * escala, a = giro + k * 0.34;
                  const [la, ln] = desloca(lat, lng, Math.cos(a) * r, Math.sin(a) * r);
                  pts.push(ln, la, 55_000 + k * 4_000);
                }
                return Cesium.Cartesian3.fromDegreesArrayHeights(pts);
              }) as never,
              width: 5, arcType: Cesium.ArcType.GEODESIC,
              material: new Cesium.PolylineGlowMaterialProperty({ color: cor("#e0f2fe", 0.9), glowPower: 0.25 }),
            },
          });
        }
        particulas(10, "#bae6fd", 180_000, 300, 5);
        ds.entities.add({ id: id("olho"), position: Cesium.Cartesian3.fromDegrees(lng, lat, 80_000),
          point: { pixelSize: cb(() => 10 + 3 * Math.sin(tempo() * 3 + fase)) as never, color: cor("#ffffff", 0.95), outlineColor: cor("#0284c7", 1), outlineWidth: 3, distanceDisplayCondition: dist } });
      } else if (ev.kind === "earthquake") {
        anel(3, 620, "#fbbf24", 2.6);
        ds.entities.add({ id: id("epicentro"), position: cb(() => {
            const tremor = parado ? 0 : Math.sin(tempo() * 26 + fase) * 7;
            const [la, ln] = desloca(lat, lng, tremor, Math.cos(tempo() * 23 + fase) * 7);
            return Cesium.Cartesian3.fromDegrees(ln, la, 35_000);
          }) as never,
          point: { pixelSize: 13, color: cor("#f59e0b", 1), outlineColor: Cesium.Color.WHITE, outlineWidth: 3, distanceDisplayCondition: dist } });
      } else if (ev.kind === "tsunami") {
        // Frente de onda avançando: arcos concêntricos expandindo + espuma
        anel(4, 780, "#38bdf8", 3.4, 22_000);
        particulas(12, "#e0f2fe", 60_000, 420, 4.5);
      } else if (ev.kind === "flood") {
        anel(2, 330, "#2563eb", 3.8, 18_000);
        ds.entities.add({ id: id("agua"), position: Cesium.Cartesian3.fromDegrees(lng, lat, 20_000),
          ellipse: { semiMajorAxis: 190_000 * escala, semiMinorAxis: 150_000 * escala, height: 28_000,
            material: new Cesium.ColorMaterialProperty(cb(() => cor("#1d4ed8", 0.3 + 0.16 * Math.sin(tempo() * 1.4 + fase)))),
            outline: true, outlineColor: cor("#93c5fd", 0.9) } });
        particulas(8, "#93c5fd", 90_000, 180, 4);
      } else if (ev.kind === "wildfire") {
        particulas(14, "#f97316", 260_000, 95, 8, 70, "chama"); // chamas
        particulas(8, "#9ca3af", 520_000, 150, 10, 190, "fumaca"); // fumaça derivando
        anel(1, 170, "#ef4444", 2.2, 16_000);
      } else if (ev.kind === "volcano") {
        particulas(16, "#ef4444", 620_000, 120, 7, 0, "lava"); // erupção/lava
        particulas(9, "#6b7280", 900_000, 230, 11, 160, "cinza"); // cinza
        anel(2, 260, "#b91c1c", 3, 20_000);
      } else { // drought: sol pulsante + calor subindo
        ds.entities.add({ id: id("sol"), position: Cesium.Cartesian3.fromDegrees(lng, lat, 120_000),
          point: { pixelSize: cb(() => 16 + 6 * Math.sin(tempo() * 2 + fase)) as never, color: cor("#facc15", 0.95), outlineColor: cor("#f97316", 1), outlineWidth: 4, distanceDisplayCondition: dist } });
        anel(2, 380, "#f59e0b", 4.2, 18_000);
        particulas(8, "#fdba74", 300_000, 200, 4.5);
      }
    });
    return () => {
      if (!viewer.isDestroyed() && desastreDsRef.current === ds) {
        viewer.dataSources.remove(ds, true);
        desastreDsRef.current = null;
      }
    };
    // hazardsAnimSig resume os eventos animados; sem mudança, não reconstrói
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cesiumReady, hazardsAnimSig, props.reduzirMovimento]);

  return (
    <div className="cesium-globe-wrap">
      <div ref={containerRef} className="cesium-globe-canvas" aria-label="Globo Cesium com imagens de satélite e camadas de risco" />
      {globoErro && (
        <div className="cesium-fallback" role="status">
          <span aria-hidden>◎</span>
          <b>Globo 3D indisponível neste aparelho</b>
          <p>Seu navegador não conseguiu desenhar o globo agora. Os dados, alertas e o feed continuam funcionando normalmente.</p>
          <button onClick={() => { setGloboErro(false); setCesiumReady(false); setTentativa((t) => t + 1); }}>
            Tentar de novo
          </button>
        </div>
      )}
    </div>
  );
});

export default CesiumGlobeCanvas;
