export type EnsoPhase = "el_nino_signal" | "la_nina_signal" | "neutral";

export interface EnsoState {
  period: string;
  anomalyC: number;
  phase: EnsoPhase;
  source: "NOAA Climate Prediction Center";
  sourceUrl: string;
  updatedAt: string;
}

const ONI_URL = "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt";
const CACHE_MS = 6 * 60 * 60 * 1000;
let cached: { expiresAt: number; state: EnsoState } | null = null;

export async function fetchEnsoState(): Promise<EnsoState> {
  if (cached && cached.expiresAt > Date.now()) return cached.state;

  const response = await fetch(ONI_URL, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`NOAA CPC respondeu ${response.status}`);
  const lines = (await response.text()).split(/\r?\n/);
  const rows = lines.map((line) => line.trim().split(/\s+/)).filter((parts) => {
    return parts.length >= 4 && /^[A-Z]{3}$/.test(parts[0]) && /^\d{4}$/.test(parts[1]) && Number.isFinite(Number(parts[3]));
  });
  const latest = rows.at(-1);
  if (!latest) throw new Error("Índice ONI indisponível");

  const anomalyC = Number(latest[3]);
  const state: EnsoState = {
    period: `${latest[0]} ${latest[1]}`,
    anomalyC,
    phase: anomalyC >= 0.5 ? "el_nino_signal" : anomalyC <= -0.5 ? "la_nina_signal" : "neutral",
    source: "NOAA Climate Prediction Center",
    sourceUrl: ONI_URL,
    updatedAt: new Date().toISOString(),
  };
  cached = { expiresAt: Date.now() + CACHE_MS, state };
  return state;
}