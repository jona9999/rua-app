/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/LocationMap.tsx
 * O que é: Mapa Leaflet de um local específico.
 * ✅ PODE ALTERAR visual.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useRef } from "react";
import type { Post } from "@shared/schema";

interface LocationMapProps {
  lat: number | null;
  lng: number | null;
  onLocationSelect?: (lat: number, lng: number) => void;
  onViewChange?: (lat: number, lng: number) => void;
  interactive?: boolean;
  zoom?: number;
  posts?: Post[];
  onPostSelect?: (post: Post) => void;
  hazard?: { level: string; label: string };
  hazardEvents?: Array<{
    id: string;
    kind: string;
    name: string;
    latitude: number;
    longitude: number;
    alertLevel: string;
    source: string;
  }>;
}

declare global {
  interface Window {
    L: any;
  }
}

export default function LocationMap({
  lat,
  lng,
  onLocationSelect,
  onViewChange,
  interactive = false,
  zoom = 14,
  posts = [],
  onPostSelect,
  hazard,
  hazardEvents = [],
}: LocationMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const postLayerRef = useRef<any>(null);
  const hazardLayerRef = useRef<any>(null);
  const callbacksRef = useRef({ onLocationSelect, onViewChange, onPostSelect });
  callbacksRef.current = { onLocationSelect, onViewChange, onPostSelect };

  const defaultLat = lat ?? -11.9840909;
  const defaultLng = lng ?? -41.8235955;

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const L = window.L;
    if (!L) return;

    const map = L.map(mapRef.current, {
      center: [defaultLat, defaultLng],
      zoom,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: true,
      zoomSnap: 0.5,
    });

    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 19,
      attribution: "Tiles © Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    }).addTo(map);

    postLayerRef.current = L.layerGroup().addTo(map);
    hazardLayerRef.current = L.layerGroup().addTo(map);

    const locationIcon = L.divIcon({
      html: `<div style="width:24px;height:24px;background:#62d8c8;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.5)"></div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 24],
      className: "",
    });

    if (interactive) {
      map.on("click", (event: any) => {
        const { lat: clickLat, lng: clickLng } = event.latlng;
        if (markerRef.current) map.removeLayer(markerRef.current);
        markerRef.current = L.marker([clickLat, clickLng], { icon: locationIcon }).addTo(map);
        callbacksRef.current.onLocationSelect?.(clickLat, clickLng);
      });
    }

    map.on("moveend", () => {
      const center = map.getCenter();
      callbacksRef.current.onViewChange?.(center.lat, center.lng);
    });

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
      postLayerRef.current = null;
      hazardLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || lat == null || lng == null) return;
    const current = map.getCenter();
    const moved = Math.abs(current.lat - lat) > 0.0001 || Math.abs(current.lng - lng) > 0.0001;
    if (moved || Math.abs(map.getZoom() - zoom) > 0.1) {
      map.setView([lat, lng], zoom, { animate: true, duration: 0.45 });
    }
  }, [lat, lng, zoom]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = window.L;
    if (!map || !L || !postLayerRef.current) return;
    postLayerRef.current.clearLayers();
    posts.filter((post) => post.lat != null && post.lng != null).forEach((post) => {
      const color = post.gravity === "critica" ? "#ef625e" : post.gravity === "alta" ? "#e1ad4b" : "#57c9cb";
      const postIcon = L.divIcon({
        html: `<div aria-label="Denúncia: ${escapeHtml(post.title)}" style="width:16px;height:16px;background:${color};border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 5px ${color}33,0 2px 8px #0008"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
        className: "",
      });
      const marker = L.marker([post.lat, post.lng], { icon: postIcon })
        .addTo(postLayerRef.current)
        .on("click", () => {
          map.setView([post.lat, post.lng], Math.max(map.getZoom(), 17), { animate: true });
          callbacksRef.current.onPostSelect?.(post);
        })
        .bindPopup(`<strong>${escapeHtml(post.title)}</strong><br>${escapeHtml(post.neighborhood ?? "Localização registrada")}`);
      marker.bindTooltip("Denúncia", { direction: "top", offset: [0, -8] });
    });
  }, [posts]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = window.L;
    if (!map || !L || !hazardLayerRef.current || lat == null || lng == null) return;
    hazardLayerRef.current.clearLayers();
    if (!hazard || hazard.level === "MONITORADO") return;
    const color = hazard.level === "ELEVADO" ? "#ef625e" : "#e1ad4b";
    L.circle([lat, lng], {
      radius: hazard.level === "ELEVADO" ? 1200 : 800,
      color,
      fillColor: color,
      fillOpacity: 0.1,
      weight: 2,
      dashArray: "6 8",
    }).addTo(hazardLayerRef.current).bindTooltip(`Sinal ambiental: ${hazard.label}`, { sticky: true });
    hazardEvents.forEach((event) => {
      const color = event.alertLevel === "Red" ? "#c76555" : event.alertLevel === "Orange" ? "#d0a15b" : "#9ea862";
      const marker = L.circleMarker([event.latitude, event.longitude], {
        radius: event.kind === "cyclone" ? 8 : 6,
        color: "#f4e3bc",
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.88,
      }).addTo(hazardLayerRef.current);
      marker.bindTooltip(`${escapeHtml(event.name)} · ${escapeHtml(event.source)} · ${event.alertLevel}`, { sticky: true });
    });
  }, [hazard, hazardEvents, lat, lng]);

  return <div ref={mapRef} className="w-full h-full rounded-md" aria-label="Mapa interativo de ruas e sinais na área selecionada" />;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[character] ?? character));
}