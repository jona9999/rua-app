/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/LiveGlobe.tsx
 * O que é: Globo principal: monta Cesium, camadas, toque num local e cartão do lugar.
 * ⚠️ CUIDADO: toque/nitidez no celular são críticos; testar sempre.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Crosshair, Flame, ImageIcon, MapPin, Maximize2, Minus, Plus, Waves } from "lucide-react";
import * as THREE from "three";
import type { Post } from "@shared/schema";
import LocationMap from "@/components/LocationMap";

export interface FocusLocation {
  id: "planet" | "souto-soares";
  label: string;
  shortLabel: string;
  lat: number | null;
  lng: number | null;
}

export const FOCUS_LOCATIONS: FocusLocation[] = [
  { id: "planet", label: "Planeta inteiro", shortLabel: "PLANETA", lat: null, lng: null },
  { id: "souto-soares", label: "Souto Soares, BA", shortLabel: "SOUTO SOARES", lat: -11.9840909, lng: -41.8235955 },
];

interface LiveGlobeProps {
  posts?: Post[];
  weather?: {
    temperature?: number;
    weatherDescription?: string;
    alertLevel?: string;
    precipitation?: number;
    forecast?: Array<{
      date: string;
      description: string;
      temperatureMax: number | null;
      precipitationSum: number;
      precipitationProbability: number;
      alertLevel: string;
      heatSignal: boolean;
    }>;
  };
  enso?: { period: string; anomalyC: number; phase: "el_nino_signal" | "la_nina_signal" | "neutral" } | null;
  locationId: FocusLocation["id"];
  onLocationChange: (location: FocusLocation["id"]) => void;
  onViewChange?: (location: { lat: number; lng: number }) => void;
}

interface RoadContext {
  source: string;
  roads: Array<{ name: string; highwayLabel: string; surfaceLabel: string; litLabel?: string }>;
}

interface StreetImagery {
  source: string;
  available: boolean;
  message: string;
  images: Array<{ id: string; url: string; lat: number; lng: number; capturedAt?: string | null }>;
}

export default function LiveGlobe({
  posts = [],
  weather,
  enso = null,
  locationId,
  onLocationChange,
  onViewChange,
}: LiveGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const interactionRef = useRef<HTMLDivElement>(null);
  const rotation = useRef({ x: 0.18, y: -0.45 });
  const drag = useRef({ active: false, moved: false, x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ distance: number; zoom: number } | null>(null);
  const zoomRef = useRef(0);
  const [zoom, setZoom] = useState(0);
  const [selected, setSelected] = useState<Post | null>(null);
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [mapCenter, setMapCenter] = useState({ lat: -11.9840909, lng: -41.8235955 });
  const [roadContext, setRoadContext] = useState<RoadContext | null>(null);
  const [roadError, setRoadError] = useState(false);
  const [imagery, setImagery] = useState<StreetImagery | null>(null);
  const [imageryError, setImageryError] = useState(false);
  const [heatLayerEnabled, setHeatLayerEnabled] = useState(true);
  const [ensoLayerEnabled, setEnsoLayerEnabled] = useState(true);
  const visiblePosts = useMemo(
    () => posts.filter((post) => post.lat != null && post.lng != null).slice(0, 60),
    [posts],
  );
  const focusLocation = FOCUS_LOCATIONS.find((item) => item.id === locationId) ?? FOCUS_LOCATIONS[1];
  const mapMode = zoom >= 1.25;
  const streetMode = zoom >= 3.25;
  const mapZoom = Math.min(19, Math.max(6, Math.round(6 + (zoom - 1.25) * 3.6)));
  const nearbyPosts = useMemo(() => {
    const radiusKm = streetMode ? 2.5 : 80;
    return visiblePosts.filter((post) => distanceKm(mapCenter.lat, mapCenter.lng, post.lat!, post.lng!) <= radiusKm);
  }, [mapCenter.lat, mapCenter.lng, streetMode, visiblePosts]);
  const analysis = useMemo(
    () => analyzePosts(nearbyPosts, weather, roadContext),
    [nearbyPosts, roadContext, weather],
  );
  const forecastRisk = weather?.forecast?.reduce<(typeof weather.forecast)[number] | null>((highest, day) => {
    const rank = (value: string) => ({ critico: 4, alto: 3, medio: 2, baixo: 1 }[value] ?? 0);
    return !highest || rank(day.alertLevel) + (day.heatSignal ? 2 : 0) > rank(highest.alertLevel) + (highest.heatSignal ? 2 : 0) ? day : highest;
  }, null);
  const forecastDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    timeZone: "America/Bahia",
  });
  const forecastRiskActive = forecastRisk && (
    forecastRisk.alertLevel === "critico" ||
    forecastRisk.alertLevel === "alto" ||
    forecastRisk.alertLevel === "medio" ||
    forecastRisk.heatSignal
  );
  const forecastRiskLabel = forecastRiskActive
    ? `Previsão ${forecastDate(forecastRisk.date)}: ${forecastRisk.description}${forecastRisk.temperatureMax == null ? "" : ` · máx. ${forecastRisk.temperatureMax.toFixed(1)}°C`}`
    : analysis.problem;

  useEffect(() => {
    const next = focusLocation.lat != null && focusLocation.lng != null
      ? { lat: focusLocation.lat, lng: focusLocation.lng }
      : centerFromRotation(rotation.current);
    setMapCenter(next);
    setSelected(null);
    if (focusLocation.id === "planet") {
      zoomRef.current = 0;
      setZoom(0);
    } else {
      zoomRef.current = 2.1;
      setZoom(2.1);
    }
    onViewChange?.(next);
  }, [focusLocation.id]);

  useEffect(() => {
    if (!mapMode) {
      setRoadContext(null);
      setRoadError(false);
      setImagery(null);
      setImageryError(false);
      return;
    }
    const controller = new AbortController();
    setRoadError(false);
    fetch(`/api/road-context?lat=${mapCenter.lat.toFixed(5)}&lng=${mapCenter.lng.toFixed(5)}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("road-context");
        return response.json() as Promise<RoadContext>;
      })
      .then(setRoadContext)
      .catch((error) => {
        if (error.name !== "AbortError") setRoadError(true);
      });
    return () => controller.abort();
  }, [mapCenter.lat, mapCenter.lng, mapMode]);

  useEffect(() => {
    if (!streetMode) return;
    const controller = new AbortController();
    setImageryError(false);
    fetch(`/api/street-imagery?lat=${mapCenter.lat.toFixed(5)}&lng=${mapCenter.lng.toFixed(5)}&zoomLevel=${mapZoom}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("street-imagery");
        return response.json() as Promise<StreetImagery>;
      })
      .then(setImagery)
      .catch((error) => {
        if (error.name !== "AbortError") setImageryError(true);
      });
    return () => controller.abort();
  }, [mapCenter.lat, mapCenter.lng, mapZoom, streetMode]);

  useEffect(() => {
    if (!canvasRef.current || mapMode) return;
    const canvas = canvasRef.current;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.z = 4.25;
    const webglContext = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!webglContext) {
      setWebglAvailable(false);
      return;
    }
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      setWebglAvailable(true);
    } catch {
      setWebglAvailable(false);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const resize = () => {
      const width = canvas.clientWidth || 500;
      const height = canvas.clientHeight || 380;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);

    const textureLoader = new THREE.TextureLoader();
    const globe = new THREE.Group();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.42, 64, 64),
      new THREE.MeshPhongMaterial({
        map: textureLoader.load("https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg"),
        bumpMap: textureLoader.load("https://threejs.org/examples/textures/planets/earth_normal_2048.jpg"),
        bumpScale: 0.035,
        specular: new THREE.Color("#2c9a9c"),
        shininess: 9,
      }),
    );
    globe.add(sphere);
    globe.add(new THREE.Mesh(
      new THREE.SphereGeometry(1.48, 48, 48),
      new THREE.MeshBasicMaterial({ color: "#5ee7e0", transparent: true, opacity: 0.09, side: THREE.BackSide }),
    ));

    const points = new THREE.Group();
    visiblePosts.forEach((post) => {
      const lat = ((post.lat ?? 0) * Math.PI) / 180;
      const lng = ((post.lng ?? 0) * Math.PI) / 180;
      const radius = 1.47;
      const position = new THREE.Vector3(
        radius * Math.cos(lat) * Math.cos(lng),
        radius * Math.sin(lat),
        radius * Math.cos(lat) * Math.sin(lng),
      );
      const color = markerTone(post);
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 12, 12),
        new THREE.MeshBasicMaterial({ color }),
      );
      dot.position.copy(position);
      dot.userData.post = post;
      points.add(dot);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.055, 0.07, 24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, side: THREE.DoubleSide }),
      );
      ring.position.copy(position);
      ring.lookAt(new THREE.Vector3(0, 0, 0));
      ring.userData.post = post;
      points.add(ring);
    });
    let forecastRing: THREE.Mesh | null = null;
    if (heatLayerEnabled && forecastRisk && (forecastRisk.alertLevel === "critico" || forecastRisk.alertLevel === "alto" || forecastRisk.alertLevel === "medio" || forecastRisk.heatSignal)) {
      const lat = ((focusLocation.lat ?? -11.9840909) * Math.PI) / 180;
      const lng = ((focusLocation.lng ?? -41.8235955) * Math.PI) / 180;
      const position = new THREE.Vector3(
        1.51 * Math.cos(lat) * Math.cos(lng),
        1.51 * Math.sin(lat),
        1.51 * Math.cos(lat) * Math.sin(lng),
      );
      const color = forecastRisk.heatSignal || forecastRisk.alertLevel === "critico" ? "#ef625e" : "#e1ad4b";
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), new THREE.MeshBasicMaterial({ color }));
      marker.position.copy(position);
      points.add(marker);
      forecastRing = new THREE.Mesh(
        new THREE.RingGeometry(0.075, 0.095, 32),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
      );
      forecastRing.position.copy(position);
      forecastRing.lookAt(new THREE.Vector3(0, 0, 0));
      points.add(forecastRing);
    }
    const ensoParticles: THREE.Mesh[] = [];
    const ensoStartedAt = performance.now();
    if (ensoLayerEnabled) {
      const ensoColor = enso?.phase === "el_nino_signal" ? "#f07848" : enso?.phase === "la_nina_signal" ? "#57aee0" : "#9aaeb0";
      const equatorialArc = Array.from({ length: 33 }, (_, index) => {
        const longitude = (-170 + (index / 32) * 50) * Math.PI / 180;
        return new THREE.Vector3(1.505 * Math.cos(longitude), 0, 1.505 * Math.sin(longitude));
      });
      const ensoBand = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(equatorialArc), 48, 0.009, 6, false),
        new THREE.MeshBasicMaterial({ color: ensoColor, transparent: true, opacity: 0.72 }),
      );
      points.add(ensoBand);
      if (enso?.phase !== "neutral") {
        for (let index = 0; index < 9; index += 1) {
          const particle = new THREE.Mesh(
            new THREE.SphereGeometry(0.023, 10, 10),
            new THREE.MeshBasicMaterial({ color: ensoColor, transparent: true, opacity: 0.92 }),
          );
          ensoParticles.push(particle);
          points.add(particle);
        }
      }
    }
    globe.add(points);
    scene.add(globe);
    scene.add(new THREE.AmbientLight("#8ddbd4", 1.5));
    const keyLight = new THREE.DirectionalLight("#d5fff3", 2.4);
    keyLight.position.set(-3, 2, 4);
    scene.add(keyLight);

    const raycaster = new THREE.Raycaster();
    const onCanvasClick = (event: MouseEvent) => {
      if (drag.current.moved) return;
      const rect = canvas.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(points.children).find((intersection) => intersection.object.userData.post)?.object.userData.post as Post | undefined;
      if (hit) setSelected(hit);
    };
    canvas.addEventListener("click", onCanvasClick);

    let frame = 0;
    const animate = () => {
      globe.rotation.x = rotation.current.x;
      globe.rotation.y = rotation.current.y;
      if (forecastRing) forecastRing.scale.setScalar(1 + Math.sin(performance.now() / 420) * 0.18);
      const elapsed = (performance.now() - ensoStartedAt) / 14000;
      ensoParticles.forEach((particle, index) => {
        const progress = (elapsed + index / ensoParticles.length) % 1;
        const longitude = (-170 + progress * 50) * Math.PI / 180;
        const latitude = Math.sin(performance.now() / 950 + index) * 0.022;
        particle.position.set(
          1.53 * Math.cos(latitude) * Math.cos(longitude),
          1.53 * Math.sin(latitude),
          1.53 * Math.cos(latitude) * Math.sin(longitude),
        );
        const pulse = 0.8 + Math.sin(performance.now() / 300 + index) * 0.2;
        particle.scale.setScalar(pulse);
      });
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("click", onCanvasClick);
      window.removeEventListener("resize", resize);
      renderer.dispose();
      sphere.geometry.dispose();
      (sphere.material as THREE.Material).dispose();
      points.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const material = object.material;
          if (Array.isArray(material)) material.forEach((item) => item.dispose());
          else material.dispose();
        }
      });
    };
  }, [enso, ensoLayerEnabled, focusLocation.id, forecastRisk, heatLayerEnabled, mapMode, visiblePosts]);

  useEffect(() => {
    const surface = interactionRef.current;
    if (!surface || mapMode) return;
    const onPointerDown = (event: PointerEvent) => {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      drag.current = { active: true, moved: false, x: event.clientX, y: event.clientY };
      surface.setPointerCapture(event.pointerId);
      if (pointers.current.size === 2) {
        const [first, second] = Array.from(pointers.current.values());
        pinchStart.current = { distance: Math.hypot(second.x - first.x, second.y - first.y), zoom: zoomRef.current };
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size >= 2 && pinchStart.current) {
        const [first, second] = Array.from(pointers.current.values());
        const distance = Math.hypot(second.x - first.x, second.y - first.y);
        const ratio = distance / Math.max(1, pinchStart.current.distance);
        const nextZoom = Math.max(0, Math.min(5, pinchStart.current.zoom + (ratio - 1) * 3));
        zoomRef.current = nextZoom;
        setZoom(nextZoom);
        return;
      }
      if (!drag.current.active) return;
      const dx = event.clientX - drag.current.x;
      const dy = event.clientY - drag.current.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.current.moved = true;
      rotation.current.y += dx * 0.008;
      rotation.current.x = Math.max(-0.75, Math.min(0.75, rotation.current.x + dy * 0.005));
      drag.current.x = event.clientX;
      drag.current.y = event.clientY;
    };
    const stopDrag = (event?: PointerEvent) => {
      if (event) pointers.current.delete(event.pointerId);
      if (pointers.current.size < 2) pinchStart.current = null;
      if (!pointers.current.size) {
        drag.current.active = false;
        if (zoomRef.current >= 1.25 && locationId === "planet") {
          const next = centerFromRotation(rotation.current);
          setMapCenter(next);
          onViewChange?.(next);
        }
      }
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const next = Math.max(0, Math.min(5, zoomRef.current + (event.deltaY < 0 ? 0.5 : -0.5)));
      zoomRef.current = next;
      setZoom(next);
      if (next >= 1.25 && locationId === "planet") {
        const center = centerFromRotation(rotation.current);
        setMapCenter(center);
        onViewChange?.(center);
      }
    };
    surface.addEventListener("pointerdown", onPointerDown);
    surface.addEventListener("pointermove", onPointerMove);
    surface.addEventListener("pointerup", stopDrag);
    surface.addEventListener("pointercancel", stopDrag);
    surface.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      surface.removeEventListener("pointerdown", onPointerDown);
      surface.removeEventListener("pointermove", onPointerMove);
      surface.removeEventListener("pointerup", stopDrag);
      surface.removeEventListener("pointercancel", stopDrag);
      surface.removeEventListener("wheel", onWheel);
    };
  }, [locationId, mapMode, onViewChange]);

  function changeZoom(amount: number) {
    const next = Math.max(0, Math.min(5, Number((zoom + amount).toFixed(2))));
    zoomRef.current = next;
    setZoom(next);
    if (next >= 1.25 && locationId === "planet") {
      const center = centerFromRotation(rotation.current);
      setMapCenter(center);
      onViewChange?.(center);
    }
  }

  function selectLocation(nextId: FocusLocation["id"]) {
    onLocationChange(nextId);
  }

  function handleMapViewChange(lat: number, lng: number) {
    if (locationId === "planet" || streetMode) {
      const next = { lat, lng };
      setMapCenter(next);
      onViewChange?.(next);
    }
  }

  return (
    <section className="live-globe-panel" aria-label="Mapa único da RUA com globo, denúncias e análise de risco">
      <div className="panel-heading globe-heading">
        <div>
          <span className="panel-kicker"><span className="live-dot" /> MAPA ÚNICO · DADOS AO VIVO</span>
          <span className="panel-title">{mapMode ? streetMode ? "VISÃO DA RUA · SOUTO SOARES" : "REGIÃO MONITORADA" : "PLANETA · CAMADAS RUA"}</span>
        </div>
        <span className="panel-code">{visiblePosts.length} DENÚNCIAS</span>
      </div>
      <div className="location-switcher" role="group" aria-label="Escolher localização do mapa">
        {FOCUS_LOCATIONS.map((item) => (
          <button
            key={item.id}
            className={item.id === locationId ? "is-active" : ""}
            onClick={() => selectLocation(item.id)}
            aria-pressed={item.id === locationId}
          >
            <MapPin /> {item.shortLabel}
          </button>
        ))}
      </div>
      <div className="globe-layer-switcher" role="group" aria-label="Camadas climáticas">
        <button className={heatLayerEnabled ? "is-active heat" : ""} aria-pressed={heatLayerEnabled} onClick={() => setHeatLayerEnabled((enabled) => !enabled)}>
          <Flame /> Calor · 72H
        </button>
        <button className={ensoLayerEnabled ? "is-active enso" : ""} aria-pressed={ensoLayerEnabled} onClick={() => setEnsoLayerEnabled((enabled) => !enabled)}>
          <Waves /> ENSO · Niño 3.4
        </button>
        <span>{enso ? `${enso.period} · ONI ${enso.anomalyC > 0 ? "+" : ""}${enso.anomalyC.toFixed(2)}°C` : "Lendo índice NOAA CPC"}</span>
      </div>
      <div className={`globe-stage globe-stage-webgl ${mapMode ? "globe-map-mode" : ""}`}>
        {mapMode ? (
          <div className="embedded-map">
            <LocationMap
              lat={mapCenter.lat}
              lng={mapCenter.lng}
              zoom={mapZoom}
              posts={nearbyPosts}
              onPostSelect={(post) => {
                setSelected(post);
                if (post.lat != null && post.lng != null) {
                  const next = { lat: post.lat, lng: post.lng };
                  setMapCenter(next);
                  onViewChange?.(next);
                }
              }}
              onViewChange={handleMapViewChange}
              hazard={{
                level: forecastRiskActive && (forecastRisk.alertLevel === "critico" || forecastRisk.alertLevel === "alto" || forecastRisk.heatSignal)
                  ? "ELEVADO"
                  : forecastRisk?.alertLevel === "medio" || analysis.level !== "MONITORADO" ? "ATENÇÃO" : "MONITORADO",
                label: forecastRiskLabel,
              }}
            />
            <div className="map-focus-label"><MapPin /> {streetMode ? "RUA · INFRAESTRUTURA + DENÚNCIAS" : `${focusLocation.label} · CAMADAS AO VIVO`}</div>
            <div className="layer-key" aria-label="Legenda das camadas">
              <span><i className="layer-dot report" /> Denúncias</span>
              <span><i className="layer-dot hazard" /> Sinais de desastre</span>
              <span><i className="layer-dot infra" /> Infraestrutura OSM</span>
            </div>
            <div className="street-analysis">
              <div className="street-analysis-title"><Crosshair /> ANÁLISE CONTEXTUAL <span>{forecastRiskActive && (forecastRisk.alertLevel === "critico" || forecastRisk.alertLevel === "alto" || forecastRisk.heatSignal) ? "ELEVADO" : analysis.level}</span></div>
              <b>{forecastRiskLabel}</b>
              <p>{analysis.reason}</p>
              <div className="street-analysis-tags">{analysis.signals.map((signal) => <span key={signal}>{signal}</span>)}</div>
              {streetMode && (
                <div className="road-profile">
                  <strong>{roadContext?.roads[0]?.name ?? (roadError ? "Leitura da via indisponível" : "Lendo a via...")}</strong>
                  <span>{roadContext?.roads[0] ? `${roadContext.roads[0].highwayLabel} · ${roadContext.roads[0].surfaceLabel}${roadContext.roads[0].litLabel ? ` · ${roadContext.roads[0].litLabel}` : ""}` : roadError ? "Denúncias continuam disponíveis." : "Consultando atributos viários"}</span>
                </div>
              )}
              {streetMode && (
                <div className="imagery-status">
                  <ImageIcon />
                  <span>{imageryError ? "Fonte de imagens indisponível." : imagery?.available ? `${imagery.images.length} imagem(ns) pública(s) disponível(is) para inspeção.` : imagery?.message ?? "Verificando cobertura de imagens..."}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div ref={interactionRef} className="globe-interaction-surface">
            {webglAvailable ? (
              <canvas ref={canvasRef} className="webgl-canvas" aria-label="Globo Terra 3D interativo com pontos de denúncia" />
            ) : (
              <div className="globe-fallback" role="img" aria-label="Globo com ocorrências monitoradas">
                <div className="fallback-grid" />
                {visiblePosts.slice(0, 16).map((post, index) => (
                  <button
                    key={post.id}
                    className="fallback-marker"
                    style={{ left: `${15 + ((index * 37) % 70)}%`, top: `${20 + ((index * 23) % 55)}%`, backgroundColor: markerTone(post) }}
                    onClick={() => setSelected(post)}
                    aria-label={`Ver denúncia: ${post.title}`}
                  />
                ))}
                <span className="fallback-caption">GLOBO 2D · FALLBACK SEM GPU</span>
              </div>
            )}
            <div className="globe-hud"><span><i className="hud-line" /> ARRASTE PARA GIRAR</span><span><i className="hud-line" /> ROLE OU USE PINÇA PARA APROXIMAR</span></div>
          </div>
        )}
        <div className="globe-controls">
          <button onClick={() => changeZoom(-0.5)} aria-label="Diminuir zoom"><Minus /></button>
          <button onClick={() => changeZoom(0.5)} aria-label="Aumentar zoom"><Plus /></button>
          <button onClick={() => { zoomRef.current = 0; setZoom(0); setSelected(null); onLocationChange("planet"); }} aria-label="Voltar ao globo"><Maximize2 /></button>
        </div>
        {selected && <div className="globe-selected"><button onClick={() => setSelected(null)} aria-label="Fechar detalhe">×</button><b>{selected.title}</b><span>{selected.neighborhood ?? "Localização registrada"} · denúncia {selected.gravity ?? "normal"}</span></div>}
      </div>
      {weather?.forecast?.length ? (
        <div className="globe-forecast" aria-label="Previsão meteorológica dos próximos três dias">
          {weather.forecast.map((day) => (
            <div className={`globe-forecast-day ${day.alertLevel}`} key={day.date}>
              <b>{forecastDate(day.date)}</b>
              <span>{day.description}</span>
              <strong>{day.temperatureMax == null ? "Máx. —" : `${day.temperatureMax.toFixed(1)}°C`}</strong>
              <small>{day.heatSignal ? "CALOR ELEVADO" : `CHUVA ${day.precipitationProbability}%`}</small>
            </div>
          ))}
          <p>Open-Meteo · previsão automatizada, não oficial; não representa observação por satélite.</p>
        </div>
      ) : null}
      <div className="globe-legend">
        <span><i className="legend-dot heat" /> Calor previsto</span>
        <span><i className="legend-dot enso" /> Região Niño 3.4</span>
        <span><i className="legend-dot cyan" /> Infraestrutura</span>
        <span><i className="legend-dot amber" /> Análise</span>
        <span><i className="legend-dot red" /> Denúncia crítica</span>
        <b>{mapMode ? `Zoom ${mapZoom}/19 · fonte OSM` : "Exploração global ativa"}</b>
      </div>
    </section>
  );
}

function markerTone(post: Post) {
  if (post.gravity === "critica") return "#ef625e";
  if (post.gravity === "alta") return "#e1ad4b";
  return "#57c9cb";
}

function centerFromRotation(current: { x: number; y: number }) {
  const latitude = Math.max(-70, Math.min(70, (current.x * 180) / Math.PI));
  const longitude = ((((current.y * 180) / Math.PI) + 540) % 360) - 180;
  return { lat: latitude, lng: longitude };
}

function distanceKm(latA: number, lngA: number, latB: number, lngB: number) {
  const radius = 6371;
  const latDelta = ((latB - latA) * Math.PI) / 180;
  const lngDelta = ((lngB - lngA) * Math.PI) / 180;
  const arc = Math.sin(latDelta / 2) ** 2 + Math.cos((latA * Math.PI) / 180) * Math.cos((latB * Math.PI) / 180) * Math.sin(lngDelta / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
}

function analyzePosts(posts: Post[], weather?: LiveGlobeProps["weather"], roadContext?: RoadContext | null) {
  const text = posts.map((post) => `${post.category ?? ""} ${post.title} ${post.description}`).join(" ").toLowerCase();
  const signals: string[] = [];
  if (/alag|ench|drenag|chuva/.test(text)) signals.push("água / drenagem");
  if (/buraco|paviment|estrada|acesso|ponte/.test(text)) signals.push("pavimentação");
  if (/luz|ilumina|poste|elétr/.test(text)) signals.push("iluminação");
  if (/fogo|incênd|queim/.test(text)) signals.push("incêndio");
  if (roadContext?.roads.some((road) => /terra|não pavimentada|cascalho/.test(road.surfaceLabel))) signals.push("superfície vulnerável");
  if (weather?.alertLevel && weather.alertLevel !== "normal") signals.push(`clima ${weather.alertLevel}`);
  if (!signals.length) signals.push("sem padrão dominante");
  const critical = posts.filter((post) => post.gravity === "critica").length;
  const high = posts.filter((post) => post.gravity === "alta").length;
  const level = critical > 0 || (signals.length >= 3 && high > 0) ? "ELEVADO" : high > 0 || signals.length >= 2 ? "ATENÇÃO" : "MONITORADO";
  const problem = /alag|ench|drenag/.test(text) ? "Possível pressão na drenagem" : /fogo|incênd|queim/.test(text) ? "Sinal de ocorrência de incêndio" : signals[0] === "sem padrão dominante" ? "Nenhum problema dominante identificado" : `Sinal de ${signals[0]}`;
  const reason = posts.length
    ? `${posts.length} denúncia(s) geolocalizada(s) nesta área. ${critical + high} com gravidade alta ou crítica.`
    : "Nenhuma denúncia geolocalizada próxima; leitura baseada nas camadas de infraestrutura e clima.";
  return { level, problem, reason, signals };
}

export function IncidentIcon({ category }: { category?: string | null }) {
  const value = (category ?? "").toLowerCase();
  if (value.includes("incênd") || value.includes("fogo")) return <Flame className="h-3.5 w-3.5" />;
  if (value.includes("alag") || value.includes("chuva")) return <Waves className="h-3.5 w-3.5" />;
  if (value.includes("infra")) return <AlertTriangle className="h-3.5 w-3.5" />;
  return <MapPin className="h-3.5 w-3.5" />;
}