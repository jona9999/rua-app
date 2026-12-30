/**
 * EXPLICAÇÃO DIDÁTICA — server/marine.ts
 * O que é: Dados do mar: ondas e temperatura da superfície.
 * ⚠️ CUIDADO: mostrar fonte.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { log } from "./index";

/**
 * Camada marinha real via Open-Meteo Marine API (sem chave):
 * altura/direção/período de onda + temperatura da superfície do mar (SST)
 * em pontos oceânicos grosseiros. NÃO inclui correntes oceânicas —
 * essa fonte não fornece correntes; não inventamos esse dado.
 */
export interface MarinePoint {
  latitude: number;
  longitude: number;
  waveHeightM: number;
  waveDirectionDeg: number;
  wavePeriodS: number;
  seaSurfaceTemperatureC: number | null;
  observedAt: string;
}

export interface MarineGrid {
  source: string;
  updatedAt: string;
  points: MarinePoint[];
}

const OCEAN_POINTS: [number, number][] = [
  // Costa do Brasil / Atlântico Sul
  [-3, -38], [-8, -34], [-13, -38], [-18, -38], [-23, -42], [-28, -48], [-33, -52],
  [-5, -28], [-15, -28], [-25, -32], [-35, -38],
  // Atlântico Norte / Caribe / Pacífico / Índico (contexto global)
  [15, -40], [25, -70], [35, -45], [45, -25], [10, -80], [-10, -85], [-25, -75],
  [5, -150], [-15, 165], [20, 130], [0, 80], [-20, 60], [35, 145], [50, -170], [-40, 90],
];

const CACHE_MS = 60 * 60 * 1000; // 1h — modelo marinho não muda a cada minuto
let cached: { expiresAt: number; grid: MarineGrid } | null = null;

export async function fetchMarine(): Promise<MarineGrid> {
  if (cached && cached.expiresAt > Date.now()) return cached.grid;
  const lat = OCEAN_POINTS.map(([la]) => la).join(",");
  const lng = OCEAN_POINTS.map(([, lo]) => lo).join(",");
  const url =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lng}` +
    `&current=wave_height,wave_direction,wave_period,sea_surface_temperature&timezone=UTC`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Marine API HTTP ${res.status}`);
    const payload = (await res.json()) as Array<{
      latitude: number; longitude: number;
      current?: {
        time: string; wave_height?: number; wave_direction?: number;
        wave_period?: number; sea_surface_temperature?: number;
      };
    }>;
    const points: MarinePoint[] = payload.flatMap((p) => {
      const c = p.current;
      if (!c || !Number.isFinite(c.wave_height) || !Number.isFinite(c.wave_direction)) return [];
      return [{
        latitude: p.latitude,
        longitude: p.longitude,
        waveHeightM: c.wave_height!,
        waveDirectionDeg: c.wave_direction!,
        wavePeriodS: c.wave_period ?? 0,
        seaSurfaceTemperatureC: Number.isFinite(c.sea_surface_temperature) ? c.sea_surface_temperature! : null,
        observedAt: c.time,
      }];
    });
    const grid: MarineGrid = {
      source: "Open-Meteo Marine (modelo de ondas + SST)",
      updatedAt: new Date().toISOString(),
      points,
    };
    cached = { expiresAt: Date.now() + CACHE_MS, grid };
    return grid;
  } catch (error) {
    log(`Falha na camada marinha: ${(error as Error).message}`, "marine");
    if (cached) return cached.grid;
    return { source: "Open-Meteo Marine (indisponível agora)", updatedAt: new Date().toISOString(), points: [] };
  }
}
