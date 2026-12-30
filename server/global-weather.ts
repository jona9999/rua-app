/**
 * EXPLICAÇÃO DIDÁTICA — server/global-weather.ts
 * O que é: Grade mundial de temperatura pro gradiente do globo.
 * ⚠️ CUIDADO: limite da API gratuita; usar cache e busca pelo aparelho.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { log } from "./index";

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
  resolutionDegrees: 15;
  updatedAt: string;
  points: GlobalWeatherPoint[];
}

const GRID_LATITUDES = Array.from({ length: 11 }, (_, index) => -75 + index * 15);
const GRID_LONGITUDES = Array.from({ length: 24 }, (_, index) => -180 + index * 15);
const API_URL = "https://api.open-meteo.com/v1/gfs";
const CACHE_MS = 60 * 60 * 1000; // 264 células/hora respeita o limite gratuito do Open-Meteo
let cached: { expiresAt: number; grid: GlobalWeatherGrid } | null = null;
let requestInFlight: Promise<GlobalWeatherGrid> | null = null;

function fallbackGlobalWeatherGrid(): GlobalWeatherGrid {
  const now = new Date().toISOString();
  return {
    source: "Dados indisponíveis · Open-Meteo GFS",
    sourceUrl: "https://open-meteo.com/en/docs/gfs-api",
    resolutionDegrees: 15,
    updatedAt: now,
    points: [],
  };
}

export async function fetchGlobalWeather(): Promise<GlobalWeatherGrid> {
  if (cached && cached.expiresAt > Date.now()) return cached.grid;
  if (requestInFlight) return requestInFlight;

  const request = loadGlobalWeather();
  requestInFlight = request;
  try {
    return await request;
  } finally {
    if (requestInFlight === request) requestInFlight = null;
  }
}

async function loadGlobalWeather(): Promise<GlobalWeatherGrid> {
  try {
    const coordinates = GRID_LATITUDES.flatMap((latitude) => GRID_LONGITUDES.map((longitude) => ({ latitude, longitude })));
    const params = new URLSearchParams({
      latitude: coordinates.map(({ latitude }) => latitude).join(","),
      longitude: coordinates.map(({ longitude }) => longitude).join(","),
      current: "temperature_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,weather_code,cape",
      daily: "temperature_2m_min,temperature_2m_max,apparent_temperature_max,precipitation_sum,precipitation_probability_max,weather_code,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant",
      forecast_days: "4",
      timezone: "GMT",
      cell_selection: "nearest",
    });
    const response = await fetch(`${API_URL}?${params}`, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`GFS/Open-Meteo respondeu ${response.status}`);

    const payload = await response.json() as Array<{
      latitude: number;
      longitude: number;
      current?: {
        time?: string;
        temperature_2m?: number;
        apparent_temperature?: number;
        wind_speed_10m?: number;
        wind_direction_10m?: number;
        wind_gusts_10m?: number;
        pressure_msl?: number;
        weather_code?: number;
        cape?: number;
      };
      daily?: {
        time?: string[];
        temperature_2m_min?: number[];
        temperature_2m_max?: number[];
        apparent_temperature_max?: number[];
        precipitation_sum?: number[];
        precipitation_probability_max?: number[];
        weather_code?: number[];
        wind_speed_10m_max?: number[];
        wind_gusts_10m_max?: number[];
        wind_direction_10m_dominant?: number[];
      };
    }>;
    if (!Array.isArray(payload)) throw new Error("A grade global retornou um formato inesperado");

    const points = payload.flatMap(({ latitude, longitude, current, daily }) => {
      if (!current || !daily?.time?.length || !daily.temperature_2m_min || !daily.temperature_2m_max || !daily.weather_code || !Number.isFinite(current.temperature_2m) || !Number.isFinite(current.apparent_temperature) || !Number.isFinite(current.wind_speed_10m) || !Number.isFinite(current.wind_direction_10m)) return [];
      return [{
        latitude,
        longitude,
        temperatureC: current.temperature_2m!,
        apparentTemperatureC: current.apparent_temperature!,
        windSpeedKmh: current.wind_speed_10m!,
        windDirectionDeg: current.wind_direction_10m!,
        windGustKmh: current.wind_gusts_10m ?? current.wind_speed_10m!,
        pressureHpa: current.pressure_msl ?? 0,
        weatherCode: current.weather_code ?? 0,
        capeJkg: current.cape ?? 0,
        observedAt: current.time ?? new Date().toISOString(),
        forecast: daily.time.map((date, index) => ({
          date,
          temperatureMinC: daily.temperature_2m_min![index],
          temperatureMaxC: daily.temperature_2m_max![index],
          apparentMaxC: daily.apparent_temperature_max?.[index] ?? daily.temperature_2m_max![index],
          precipitationMm: daily.precipitation_sum?.[index] ?? 0,
          precipitationProbability: daily.precipitation_probability_max?.[index] ?? 0,
          weatherCode: daily.weather_code![index],
          windMaxKmh: daily.wind_speed_10m_max?.[index] ?? 0,
          windGustMaxKmh: daily.wind_gusts_10m_max?.[index] ?? 0,
          windDirectionDeg: daily.wind_direction_10m_dominant?.[index] ?? 0,
        })),
      }];
    });
    if (points.length < coordinates.length * 0.8) throw new Error("A grade global veio incompleta");

    const grid: GlobalWeatherGrid = {
      source: "NOAA GFS via Open-Meteo",
      sourceUrl: "https://open-meteo.com/en/docs/gfs-api",
      resolutionDegrees: 15,
      updatedAt: new Date().toISOString(),
      points,
    };
    cached = { expiresAt: Date.now() + CACHE_MS, grid };
    return grid;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    log(`Falha ao atualizar grade global do Open-Meteo: ${reason}`, "weather");
    if (cached) {
      cached = { expiresAt: Date.now() + CACHE_MS, grid: cached.grid };
      return cached.grid;
    }
    const fallback = fallbackGlobalWeatherGrid();
    cached = { expiresAt: Date.now() + CACHE_MS, grid: fallback };
    return fallback;
  }
}