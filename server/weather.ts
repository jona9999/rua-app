/**
 * EXPLICAÇÃO DIDÁTICA — server/weather.ts
 * O que é: Clima local (Open-Meteo/NOAA GFS): temperatura real do ar, sensação separada.
 * ⚠️ CUIDADO: não confundir sensação com temperatura real.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { log } from "./index";

export const DEFAULT_WEATHER_LOCATION = {
  lat: -12.0891,
  lng: -41.6380,
  name: "Souto Soares, BA",
};

const WEATHER_CACHE_MS = 30 * 60 * 1000;
const WEATHER_FAILURE_CACHE_MS = 60 * 1000;
const OPEN_METEO_429_BASE_RETRY_MS = 30 * 60 * 1000;
const OPEN_METEO_429_MAX_RETRY_MS = 6 * 60 * 60 * 1000;
const weatherCache = new Map<string, { data: WeatherData; expiresAt: number; fallback: boolean }>();
const weatherRequests = new Map<string, Promise<WeatherData>>();
let openMeteoRetryAt = 0;
let openMeteo429Count = 0;

export type AlertLevel = "critico" | "alto" | "medio" | "baixo" | "normal";

export interface WeatherData {
  latitude: number;
  longitude: number;
  source: string;
  locationName: string;
  temperature: number;
  apparentTemperature?: number;
  precipitation: number;
  windspeed: number;
  humidity: number;
  weatherCode: number;
  weatherDescription: string;
  alertLevel: AlertLevel;
  alertTitle: string;
  alertMessage: string;
  emergencyAction: boolean;
  avoidAreas: string[];
  emergencyNumbers: { label: string; number: string }[];
  forecast: ForecastDay[];
  updatedAt: string;
}

export interface ForecastDay {
  date: string;
  weatherCode: number;
  description: string;
  temperatureMax: number | null;
  temperatureMin?: number | null;
  windMax?: number | null;
  precipitationSum: number;
  precipitationProbability: number;
  alertLevel: AlertLevel;
  heatSignal: boolean;
}

const WMO_DESCRIPTIONS: Record<number, string> = {
  0: "Céu limpo",
  1: "Principalmente limpo",
  2: "Parcialmente nublado",
  3: "Nublado",
  45: "Neblina",
  48: "Neblina com geada",
  51: "Garoa leve",
  53: "Garoa moderada",
  55: "Garoa intensa",
  61: "Chuva fraca",
  63: "Chuva moderada",
  65: "Chuva forte",
  66: "Chuva com geada leve",
  67: "Chuva com geada intensa",
  80: "Pancadas de chuva fracas",
  81: "Pancadas de chuva moderadas",
  82: "Pancadas de chuva violentas",
  95: "Tempestade com raios",
  96: "Tempestade com granizo leve",
  99: "Tempestade com granizo intenso",
};

export const EMERGENCY_NUMBERS = [
  { label: "Defesa Civil", number: "199" },
  { label: "Bombeiros", number: "193" },
  { label: "SAMU", number: "192" },
  { label: "Polícia", number: "190" },
];

export function classifyWeatherAlert(code: number, precipitation: number, windspeed: number): {
  level: AlertLevel;
  title: string;
  message: string;
  emergency: boolean;
  avoidAreas: string[];
} {
  // ─── IF / ELSE de classificação por gravidade ───────────────────────────────

  if (code === 99) {
    // CRÍTICO: Tempestade com granizo intenso — risco máximo
    return {
      level: "critico",
      title: "🚨 TEMPESTADE SEVERA COM GRANIZO",
      message:
        "Risco extremo de enchente e alagamento. NÃO saia de casa. " +
        "Afaste-se de janelas e áreas abertas. Ligue imediatamente para a Defesa Civil.",
      emergency: true,
      avoidAreas: ["ruas baixas", "rios", "córregos", "subterrâneos", "viadutos", "áreas rurais"],
    };
  } else if (code === 96 || code === 95) {
    // CRÍTICO: Tempestade com raios — risco muito alto
    return {
      level: "critico",
      title: "⛈️ TEMPESTADE COM RAIOS",
      message:
        "Perigo de raios e alagamentos. Evite áreas abertas, árvores e postes. " +
        "Risco elevado de enchente nas próximas horas.",
      emergency: true,
      avoidAreas: ["áreas abertas", "árvores", "postes", "rios", "córregos", "ruas alagadas"],
    };
  } else if (code === 82 || precipitation > 20 || windspeed > 60) {
    // ALTO: Chuva violenta ou vento forte
    return {
      level: "alto",
      title: "🌊 CHUVA VIOLENTA — RISCO DE ALAGAMENTO",
      message:
        "Chuva muito intensa com risco real de alagamento. Evite deslocamentos desnecessários. " +
        "Fique longe de áreas baixas e cruzamentos com água acumulada.",
      emergency: false,
      avoidAreas: ["ruas baixas", "subterrâneos", "áreas ribeirinhas", "cruzamentos alagados"],
    };
  } else if (code === 81 || code === 67 || code === 65 || precipitation > 10) {
    // ALTO: Chuva forte
    return {
      level: "alto",
      title: "🌧️ CHUVA INTENSA — ATENÇÃO REDOBRADA",
      message:
        "Chuva forte com risco de alagamentos pontuais. Evite áreas de risco. " +
        "Se estiver dirigindo, reduza a velocidade.",
      emergency: false,
      avoidAreas: ["ruas sem drenagem", "passagens molhadas", "encostas"],
    };
  } else if (code === 80 || code === 63 || code === 55 || precipitation > 1) {
    // MÉDIO: Chuva moderada
    return {
      level: "medio",
      title: "🌧️ CHUVA MODERADA — FIQUE ATENTO",
      message:
        "Chuva moderada na região. Tome cuidado ao se deslocar. " +
        "Fique atento a possíveis acúmulos de água.",
      emergency: false,
      avoidAreas: ["áreas com histórico de alagamento"],
    };
  } else if (code === 61 || code === 53 || code === 51 || code === 45 || code === 48) {
    // BAIXO: Chuva fraca ou neblina
    return {
      level: "baixo",
      title: "🌦️ CHUVA FRACA / NEBLINA",
      message: "Chuva leve ou neblina na região. Leve guarda-chuva e dirija com cuidado.",
      emergency: false,
      avoidAreas: [],
    };
  } else {
    // NORMAL: Sem alertas
    return {
      level: "normal",
      title: "",
      message: "",
      emergency: false,
      avoidAreas: [],
    };
  }
}

function classifyForecastDay(code: number, precipSum: number, precipProb: number, temperatureMax: number | null): AlertLevel {
  if (code >= 95) return "critico";
  if (code >= 80 || precipSum > 20 || precipProb > 80 || (temperatureMax != null && temperatureMax >= 40)) return "alto";
  if (code >= 61 || precipSum > 5 || precipProb > 60 || (temperatureMax != null && temperatureMax >= 37)) return "medio";
  if (code >= 51 || precipProb > 40 || (temperatureMax != null && temperatureMax >= 34)) return "baixo";
  return "normal";
}

export function getFallbackWeatherData(location: { lat?: number; lng?: number; name?: string } = DEFAULT_WEATHER_LOCATION): WeatherData {
  const lat = typeof location.lat === "number" && Number.isFinite(location.lat) ? location.lat : DEFAULT_WEATHER_LOCATION.lat;
  const lng = typeof location.lng === "number" && Number.isFinite(location.lng) ? location.lng : DEFAULT_WEATHER_LOCATION.lng;
  const city = location.name ?? DEFAULT_WEATHER_LOCATION.name;
  const updatedAt = new Date().toISOString();
  const forecast: ForecastDay[] = [
    { date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10), weatherCode: 2, description: "Parcialmente nublado", temperatureMax: 30, precipitationSum: 0.5, precipitationProbability: 20, alertLevel: "normal", heatSignal: false },
    { date: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().slice(0, 10), weatherCode: 3, description: "Nublado", temperatureMax: 29, precipitationSum: 2.8, precipitationProbability: 35, alertLevel: "baixo", heatSignal: false },
    { date: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString().slice(0, 10), weatherCode: 61, description: "Chuva fraca", temperatureMax: 28, precipitationSum: 7.5, precipitationProbability: 58, alertLevel: "medio", heatSignal: false },
  ];
  const base = {
    latitude: lat,
    longitude: lng,
    source: "Dados simulados de contingência",
    locationName: city,
    temperature: 28,
    precipitation: 0.8,
    windspeed: 14,
    humidity: 72,
    weatherCode: 2,
    weatherDescription: "Parcialmente nublado",
    alertLevel: "normal" as const,
    alertTitle: "",
    alertMessage: "",
    emergencyAction: false,
    avoidAreas: [],
    emergencyNumbers: EMERGENCY_NUMBERS,
    forecast,
    updatedAt,
  };
  const classification = classifyWeatherAlert(base.weatherCode, base.precipitation, base.windspeed);
  return {
    ...base,
    alertLevel: classification.level,
    alertTitle: classification.title,
    alertMessage: classification.message,
    emergencyAction: classification.emergency,
    avoidAreas: classification.avoidAreas,
  };
}

export async function fetchWeather(
  location: { lat?: number; lng?: number; name?: string } = DEFAULT_WEATHER_LOCATION,
): Promise<WeatherData> {
  const rawLat = typeof location.lat === "number" && Number.isFinite(location.lat) ? location.lat : DEFAULT_WEATHER_LOCATION.lat;
  const rawLng = typeof location.lng === "number" && Number.isFinite(location.lng) ? location.lng : DEFAULT_WEATHER_LOCATION.lng;
  const lat = Math.round(rawLat * 100) / 100;
  const lng = Math.round(rawLng * 100) / 100;
  const city = location.name ?? DEFAULT_WEATHER_LOCATION.name;
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(key);
  const now = Date.now();

  if (cached && cached.expiresAt > now) return { ...cached.data, locationName: city };
  const existingRequest = weatherRequests.get(key);
  if (existingRequest) return existingRequest.then((data) => ({ ...data, locationName: city }));

  const request = loadWeather({ lat, lng, name: city }, key, cached);
  weatherRequests.set(key, request);
  try {
    return await request;
  } finally {
    if (weatherRequests.get(key) === request) weatherRequests.delete(key);
  }
}

async function loadWeather(
  location: { lat: number; lng: number; name: string },
  key: string,
  cached?: { data: WeatherData; expiresAt: number; fallback: boolean },
): Promise<WeatherData> {
  const { lat, lng, name: city } = location;
  const now = Date.now();
  if (openMeteoRetryAt > now) {
    return useWeatherFallback(location, key, cached, openMeteoRetryAt - now);
  }

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,apparent_temperature,precipitation,rain,weathercode,windspeed_10m,relativehumidity_2m` +
    `&daily=precipitation_sum,weathercode,precipitation_probability_max,temperature_2m_max,temperature_2m_min,wind_speed_10m_max` +
    `&forecast_days=4` +
    `&timezone=America%2FBahia`;

  try {
    const resp = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!resp.ok) {
      if (resp.status === 429) {
        const retryAfter = resp.headers.get("retry-after");
        const retryAfterSeconds = retryAfter ? Number(retryAfter) : NaN;
        const retryAfterAt = Number.isFinite(retryAfterSeconds)
          ? Date.now() + retryAfterSeconds * 1000
          : retryAfter && Number.isFinite(Date.parse(retryAfter))
            ? Date.parse(retryAfter)
            : 0;
        openMeteo429Count = Math.min(openMeteo429Count + 1, 5);
        const backoffMs = Math.min(
          OPEN_METEO_429_BASE_RETRY_MS * 2 ** (openMeteo429Count - 1),
          OPEN_METEO_429_MAX_RETRY_MS,
        );
        openMeteoRetryAt = Math.max(openMeteoRetryAt, Date.now() + backoffMs, retryAfterAt);
      }
      throw new Error(`Open-Meteo erro: ${resp.status}`);
    }
    openMeteo429Count = 0;
    openMeteoRetryAt = 0;
    const json: any = await resp.json();

    const cur = json.current;
    const code: number = cur.weathercode;
    const precipitation: number = cur.precipitation ?? 0;
    const windspeed: number = cur.windspeed_10m ?? 0;
    const temperature: number = cur.temperature_2m ?? 0;
    const humidity: number = cur.relativehumidity_2m ?? 0;

    const classification = classifyWeatherAlert(code, precipitation, windspeed);

    const daily = json.daily;
    const forecast: ForecastDay[] = (daily.time as string[]).slice(1, 4).map((date: string, i: number) => {
      const dCode: number = daily.weathercode[i + 1];
      const dPrecip: number = daily.precipitation_sum[i + 1] ?? 0;
      const dProb: number = daily.precipitation_probability_max[i + 1] ?? 0;
      const dTemperatureMax: number | null = daily.temperature_2m_max?.[i + 1] ?? null;
      return {
        date,
        weatherCode: dCode,
        description: WMO_DESCRIPTIONS[dCode] ?? "Desconhecido",
        temperatureMax: dTemperatureMax, temperatureMin: daily.temperature_2m_min?.[i+1] ?? null, windMax: daily.wind_speed_10m_max?.[i+1] ?? null,
        precipitationSum: dPrecip,
        precipitationProbability: dProb,
        alertLevel: classifyForecastDay(dCode, dPrecip, dProb, dTemperatureMax),
        heatSignal: dTemperatureMax != null && dTemperatureMax >= 37,
      };
    });

    log(
      `🌦 Clima em ${city}: ${WMO_DESCRIPTIONS[code] ?? code} | ` +
      `${temperature}°C | ${precipitation}mm | Alerta: ${classification.level.toUpperCase()}`,
      "weather"
    );

    const data: WeatherData = {
      latitude: lat,
      longitude: lng,
      source: "Open-Meteo",
      locationName: city,
      temperature, apparentTemperature: cur.apparent_temperature ?? temperature,
      precipitation,
      windspeed,
      humidity,
      weatherCode: code,
      weatherDescription: WMO_DESCRIPTIONS[code] ?? "Desconhecido",
      alertLevel: classification.level,
      alertTitle: classification.title,
      alertMessage: classification.message,
      emergencyAction: classification.emergency,
      avoidAreas: classification.avoidAreas,
      emergencyNumbers: classification.emergency ? EMERGENCY_NUMBERS : EMERGENCY_NUMBERS.slice(0, 2),
      forecast,
      updatedAt: new Date().toISOString(),
    };
    weatherCache.set(key, { data, expiresAt: Date.now() + WEATHER_CACHE_MS, fallback: false });
    return data;
  } catch (error) {
    const retryMs = Math.max(WEATHER_FAILURE_CACHE_MS, openMeteoRetryAt - Date.now());
    if (cached && !cached.fallback) {
      weatherCache.set(key, { ...cached, expiresAt: Date.now() + retryMs });
      log(`⚠️ Open-Meteo indisponível para ${city}; mantendo a última previsão válida. Motivo: ${(error as Error).message}`, "weather");
      return cached.data;
    }
    return useWeatherFallback(location, key, cached, retryMs, error);
  }
}

function useWeatherFallback(
  location: { lat: number; lng: number; name: string },
  key: string,
  cached: { data: WeatherData; expiresAt: number; fallback: boolean } | undefined,
  retryMs: number,
  error?: unknown,
): WeatherData {
  if (cached?.fallback) {
    weatherCache.set(key, { ...cached, expiresAt: Date.now() + retryMs });
    return cached.data;
  }
  const fallback = getFallbackWeatherData(location);
  weatherCache.set(key, { data: fallback, expiresAt: Date.now() + retryMs, fallback: true });
  if (error) {
    log(`⚠️ Open-Meteo indisponível para ${location.name}; usando dados de contingência. Motivo: ${(error as Error).message}`, "weather");
  }
  return fallback;
}
