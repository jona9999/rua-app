/**
 * EXPLICAÇÃO DIDÁTICA — server/global-vulnerabilities.ts
 * O que é: Vulnerabilidades/infraestrutura por região com fonte pública.
 * ⚠️ CUIDADO: sem dado inventado.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
const WORLD_BANK_API = "https://api.worldbank.org/v2";
const WORLD_BANK_SOURCE = "https://data.worldbank.org/indicator";
const CACHE_MS = 24 * 60 * 60 * 1000;

const INDICATORS = {
  water: { id: "SH.H2O.BASW.ZS", label: "Acesso a água potável básica", unit: "% da população com acesso", url: "https://data.worldbank.org/indicator/SH.H2O.BASW.ZS" },
  food: { id: "SN.ITK.DEFC.ZS", label: "Subalimentação", unit: "% da população subalimentada", url: "https://data.worldbank.org/indicator/SN.ITK.DEFC.ZS" },
  poverty: { id: "SI.POV.DDAY", label: "Pobreza extrema (US$ 3/dia, PPC 2021)", unit: "% da população abaixo da linha", url: "https://data.worldbank.org/indicator/SI.POV.DDAY" },
  infrastructure: { id: "EG.ELC.ACCS.ZS", label: "Acesso à eletricidade", unit: "% da população com acesso", url: "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS" },
} as const;

type IndicatorKey = keyof typeof INDICATORS;
type Metric = { value: number; year: number };
type Country = {
  iso3: string;
  name: string;
  latitude: number;
  longitude: number;
} & Record<IndicatorKey, Metric | null>;

export interface GlobalVulnerabilityData {
  source: string;
  sourceUrl: string;
  updatedAt: string;
  dataWindow: string;
  indicators: typeof INDICATORS;
  countries: Country[];
}

type ApiMeta = { pages?: number; lastupdated?: string };
type ApiCountry = { id: string; name: string; region?: { id?: string }; latitude: string; longitude: string };
type ApiObservation = { countryiso3code: string; date: string; value: number | null };

let cached: { expiresAt: number; data: GlobalVulnerabilityData } | null = null;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Banco Mundial respondeu ${response.status}`);
  return response.json() as Promise<T>;
}

async function fetchIndicator(key: IndicatorKey, firstYear: number, latestYear: number) {
  const { id } = INDICATORS[key];
  const getPage = (page: number) => {
    const params = new URLSearchParams({ format: "json", date: `${firstYear}:${latestYear}`, per_page: "1000", page: String(page) });
    return fetchJson<[ApiMeta, ApiObservation[]]>(`${WORLD_BANK_API}/country/all/indicator/${id}?${params}`);
  };
  const [meta, firstRows] = await getPage(1);
  const remainingPages = Array.from({ length: Math.max(0, (meta?.pages ?? 1) - 1) }, (_, index) => index + 2);
  const remainingRows = await Promise.all(remainingPages.map(async (page) => (await getPage(page))[1] ?? []));
  const latestByCountry = new Map<string, Metric>();
  for (const row of [...(firstRows ?? []), ...remainingRows.flat()]) {
    if (!row.countryiso3code || row.value == null || !Number.isFinite(row.value)) continue;
    const year = Number(row.date);
    const current = latestByCountry.get(row.countryiso3code);
    if (Number.isInteger(year) && year >= firstYear && year <= latestYear && (!current || year > current.year)) {
      latestByCountry.set(row.countryiso3code, { value: row.value, year });
    }
  }
  return { values: latestByCountry, lastUpdated: meta?.lastupdated ?? "" };
}

export async function fetchGlobalVulnerabilities(): Promise<GlobalVulnerabilityData> {
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const latestYear = new Date().getUTCFullYear();
  const firstYear = latestYear - 6;
  const countryUrl = `${WORLD_BANK_API}/country?${new URLSearchParams({ format: "json", per_page: "400" })}`;
  const [countryPayload, water, food, poverty, infrastructure] = await Promise.all([
    fetchJson<[ApiMeta, ApiCountry[]]>(countryUrl),
    fetchIndicator("water", firstYear, latestYear).catch(() => null),
    fetchIndicator("food", firstYear, latestYear).catch(() => null),
    fetchIndicator("poverty", firstYear, latestYear).catch(() => null),
    fetchIndicator("infrastructure", firstYear, latestYear).catch(() => null),
  ]);
  const countryRows = countryPayload?.[1] ?? [];
  const countryByCode = new Map(countryRows
    .filter((country) => country.region?.id !== "NA" && country.id && country.name)
    .map((country) => [country.id, country]));
  const observations = { water, food, poverty, infrastructure };
  const countries = Array.from(countryByCode.entries()).flatMap(([iso3, country]) => {
    const latitude = Number(country.latitude);
    const longitude = Number(country.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
    const metrics = Object.fromEntries((Object.keys(INDICATORS) as IndicatorKey[]).map((key) => [key, observations[key]?.values.get(iso3) ?? null])) as Record<IndicatorKey, Metric | null>;
    if (!Object.values(metrics).some(Boolean)) return [];
    return [{ iso3, name: country.name, latitude, longitude, ...metrics }];
  });
  const sourceUpdates = [countryPayload?.[0]?.lastupdated, water?.lastUpdated, food?.lastUpdated, poverty?.lastUpdated, infrastructure?.lastUpdated].filter(Boolean).sort();
  const data: GlobalVulnerabilityData = {
    source: "World Bank Open Data",
    sourceUrl: WORLD_BANK_SOURCE,
    updatedAt: sourceUpdates[sourceUpdates.length - 1] ?? new Date().toISOString(),
    dataWindow: `${firstYear}-${latestYear} · última observação disponível por país`,
    indicators: INDICATORS,
    countries,
  };
  cached = { expiresAt: Date.now() + CACHE_MS, data };
  return data;
}