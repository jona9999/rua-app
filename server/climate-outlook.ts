/**
 * EXPLICAÇÃO DIDÁTICA — server/climate-outlook.ts
 * O que é: Perspectiva climática de meses seguintes.
 * ⚠️ CUIDADO: é tendência, não certeza.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import type { ClimateOutlook, ClimateOutlookPeriod } from "@shared/climate-outlook";

const SEASONAL_API_URL = "https://seasonal-api.open-meteo.com/v1/seasonal";
const ARCHIVE_API_URL = "https://archive-api.open-meteo.com/v1/archive";
const SEASONAL_DOCS_URL = "https://open-meteo.com/en/docs/seasonal-forecast-api";
const ARCHIVE_DOCS_URL = "https://open-meteo.com/en/docs/historical-weather-api";
const CACHE_MS = 12 * 60 * 60 * 1000;
const CLIMATOLOGY_YEARS = 30;
const PERIOD_DAYS = 5;

type CacheEntry = { expiresAt: number; outlook: ClimateOutlook };
type ClimateDaily = {
  time?: string[];
  [key: string]: unknown;
};

const cache = new Map<string, CacheEntry>();
const requests = new Map<string, Promise<ClimateOutlook>>();

function shiftDateByYears(date: string, years: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const shiftedYear = year + years;
  const shiftedDay = month === 2 && day === 29 ? 28 : day;
  return `${shiftedYear}-${String(month).padStart(2, "0")}-${String(shiftedDay).padStart(2, "0")}`;
}

function percentile(values: number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function mean(values: number[]) {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function memberValues(daily: ClimateDaily, variable: string, memberId: string, indices: number[]): number[] | null {
  const values = daily[`${variable}_member${memberId}`];
  if (!Array.isArray(values)) return null;
  const selected = indices.map((index) => values[index]);
  if (selected.some((value) => typeof value !== "number" || !Number.isFinite(value))) return null;
  return selected as number[];
}

function climatologyForPeriod(
  forecastDates: string[],
  historyByDate: Map<string, { temperature: number; precipitation: number }>,
) {
  const temperatures: number[] = [];
  const precipitations: number[] = [];
  for (let yearsAgo = 1; yearsAgo <= CLIMATOLOGY_YEARS; yearsAgo += 1) {
    const historical = forecastDates.map((date) => historyByDate.get(shiftDateByYears(date, -yearsAgo)));
    if (historical.some((day) => !day)) continue;
    const complete = historical as Array<{ temperature: number; precipitation: number }>;
    temperatures.push(mean(complete.map((day) => day.temperature)));
    precipitations.push(complete.reduce((total, day) => total + day.precipitation, 0));
  }
  if (temperatures.length < 15) return null;
  return {
    years: temperatures.length,
    temperature: mean(temperatures),
    precipitation: mean(precipitations),
  };
}

function summarizeMembers(
  seasonalDaily: ClimateDaily,
  memberIds: string[],
  indices: number[],
  climatology: ReturnType<typeof climatologyForPeriod>,
): ClimateOutlookPeriod {
  const dates = seasonalDaily.time!;
  const datesInPeriod = indices.map((index) => dates[index]);
  const temperatures: number[] = [];
  const precipitations: number[] = [];
  let warmerMembers = 0;
  let drierMembers = 0;
  let temperatureMemberCount = 0;
  let precipitationMemberCount = 0;

  for (const memberId of memberIds) {
    const memberTemperatures = memberValues(seasonalDaily, "temperature_2m_mean", memberId, indices);
    const memberPrecipitation = memberValues(seasonalDaily, "precipitation_sum", memberId, indices);
    if (memberTemperatures) {
      const temperature = mean(memberTemperatures);
      temperatures.push(temperature);
      temperatureMemberCount += 1;
      if (climatology && temperature > climatology.temperature) warmerMembers += 1;
    }
    if (memberPrecipitation) {
      const precipitation = memberPrecipitation.reduce((total, value) => total + value, 0);
      precipitations.push(precipitation);
      precipitationMemberCount += 1;
      if (climatology && precipitation < climatology.precipitation) drierMembers += 1;
    }
  }

  if (!temperatures.length || !precipitations.length) {
    throw new Error("O ensemble sazonal não retornou dados suficientes para este período");
  }

  return {
    startDate: datesInPeriod[0],
    endDate: datesInPeriod[datesInPeriod.length - 1],
    medianTemperatureC: percentile(temperatures, 0.5),
    temperatureP10C: percentile(temperatures, 0.1),
    temperatureP90C: percentile(temperatures, 0.9),
    medianPrecipitationMm: percentile(precipitations, 0.5),
    precipitationP10Mm: percentile(precipitations, 0.1),
    precipitationP90Mm: percentile(precipitations, 0.9),
    aboveNormalTemperatureMembersPct: climatology && temperatureMemberCount
      ? Math.round((warmerMembers / temperatureMemberCount) * 100)
      : null,
    belowNormalPrecipitationMembersPct: climatology && precipitationMemberCount
      ? Math.round((drierMembers / precipitationMemberCount) * 100)
      : null,
    climatologyTemperatureC: climatology?.temperature ?? null,
    climatologyPrecipitationMm: climatology?.precipitation ?? null,
    climatologyYears: climatology?.years ?? 0,
  };
}

async function fetchOutlook(
  latitude: number,
  longitude: number,
  locationName: string,
): Promise<ClimateOutlook> {
  const seasonalParams = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    daily: "temperature_2m_mean,precipitation_sum",
    forecast_days: "30",
    timezone: "auto",
  });
  const seasonalResponse = await fetch(`${SEASONAL_API_URL}?${seasonalParams}`, {
    signal: AbortSignal.timeout(25000),
  });
  if (!seasonalResponse.ok) throw new Error(`Open-Meteo Seasonal respondeu ${seasonalResponse.status}`);
  const seasonal = await seasonalResponse.json() as { daily?: ClimateDaily };
  const seasonalDaily = seasonal.daily;
  if (!seasonalDaily?.time || seasonalDaily.time.length < 30) {
    throw new Error("A API sazonal não retornou 30 dias completos");
  }

  const memberIds = Object.keys(seasonalDaily)
    .flatMap((key) => {
      const match = key.match(/^temperature_2m_mean_member(\d+)$/);
      return match ? [match[1]] : [];
    })
    .filter((memberId) => Array.isArray(seasonalDaily[`precipitation_sum_member${memberId}`]))
    .sort((a, b) => Number(a) - Number(b));
  if (memberIds.length < 10) throw new Error("A API sazonal retornou menos de 10 membros do ensemble");

  const firstDate = seasonalDaily.time[0];
  const lastDate = seasonalDaily.time[29];
  const historyParams = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    start_date: shiftDateByYears(firstDate, -CLIMATOLOGY_YEARS),
    end_date: shiftDateByYears(lastDate, -1),
    daily: "temperature_2m_mean,precipitation_sum",
    timezone: "auto",
  });
  const historyResponse = await fetch(`${ARCHIVE_API_URL}?${historyParams}`, {
    signal: AbortSignal.timeout(30000),
  });

  let historyByDate = new Map<string, { temperature: number; precipitation: number }>();
  if (historyResponse.ok) {
    const history = await historyResponse.json() as { daily?: ClimateDaily };
    const historyDaily = history.daily;
    const historyDates = historyDaily?.time;
    const temperatures = historyDaily?.temperature_2m_mean;
    const precipitations = historyDaily?.precipitation_sum;
    if (historyDates && Array.isArray(temperatures) && Array.isArray(precipitations)) {
      historyByDate = new Map(historyDates.flatMap((date, index) => {
        const temperature = temperatures[index];
        const precipitation = precipitations[index];
        return typeof temperature === "number" && Number.isFinite(temperature) &&
          typeof precipitation === "number" && Number.isFinite(precipitation)
          ? [[date, { temperature, precipitation }] as const]
          : [];
      }));
    }
  }

  const periods: ClimateOutlookPeriod[] = [];
  for (let start = 0; start < 30; start += PERIOD_DAYS) {
    const indices = Array.from({ length: Math.min(PERIOD_DAYS, 30 - start) }, (_, index) => start + index);
    const baseline = climatologyForPeriod(indices.map((index) => seasonalDaily.time![index]), historyByDate);
    periods.push(summarizeMembers(seasonalDaily, memberIds, indices, baseline));
  }
  const fullPeriod = summarizeMembers(seasonalDaily, memberIds, Array.from({ length: 30 }, (_, index) => index), climatologyForPeriod(seasonalDaily.time.slice(0, 30), historyByDate));
  const climatologyYears = Math.min(...periods.map((period) => period.climatologyYears).filter((years) => years > 0));

  return {
    latitude,
    longitude,
    locationName,
    source: "Open-Meteo Seasonal Forecast · ensemble",
    sourceUrl: SEASONAL_DOCS_URL,
    climatologySourceUrl: ARCHIVE_DOCS_URL,
    updatedAt: new Date().toISOString(),
    ensembleMembers: memberIds.length,
    climatologyYears: Number.isFinite(climatologyYears) ? climatologyYears : 0,
    summary: {
      medianTemperatureC: fullPeriod.medianTemperatureC,
      medianPrecipitationMm: fullPeriod.medianPrecipitationMm,
      aboveNormalTemperatureMembersPct: fullPeriod.aboveNormalTemperatureMembersPct,
      belowNormalPrecipitationMembersPct: fullPeriod.belowNormalPrecipitationMembersPct,
      climatologyTemperatureC: fullPeriod.climatologyTemperatureC,
      climatologyPrecipitationMm: fullPeriod.climatologyPrecipitationMm,
    },
    periods,
  };
}

export async function fetchClimateOutlook(
  location: { lat: number; lng: number; name: string },
): Promise<ClimateOutlook> {
  const latitude = Math.round(location.lat * 2) / 2;
  const longitude = Math.round(location.lng * 2) / 2;
  const key = `${latitude.toFixed(1)},${longitude.toFixed(1)}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.outlook, locationName: location.name };
  }

  const existing = requests.get(key);
  if (existing) return existing.then((outlook) => ({ ...outlook, locationName: location.name }));

  const request = fetchOutlook(latitude, longitude, location.name).then((outlook) => {
    cache.set(key, { expiresAt: Date.now() + CACHE_MS, outlook });
    return outlook;
  });
  requests.set(key, request);
  try {
    return await request;
  } finally {
    if (requests.get(key) === request) requests.delete(key);
  }
}
