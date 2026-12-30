/**
 * EXPLICAÇÃO DIDÁTICA — server/enso.ts
 * O que é: El Niño/La Niña pelo índice oficial ONI da NOAA; troca de ciclo só quando índice cruza ±0,5°C.
 * ⚠️ CUIDADO: nunca trocar por previsão; dado é mensal.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
export type EnsoPhase = "el_nino_signal" | "la_nina_signal" | "neutral";

export interface EnsoState {
  period: string;
  anomalyC: number;
  phase: EnsoPhase;
  intensidade: string;
  cicloDesde: string;
  transicao: string | null;
  historico: { period: string; anomalyC: number; phase: EnsoPhase }[];
  source: "NOAA Climate Prediction Center";
  sourceUrl: string;
  updatedAt: string;
}
const faseDe = (a: number): EnsoPhase => a >= 0.5 ? "el_nino_signal" : a <= -0.5 ? "la_nina_signal" : "neutral";
const rotulo = (f: EnsoPhase) => f === "el_nino_signal" ? "El Niño" : f === "la_nina_signal" ? "La Niña" : "Neutro";
const intensidadeDe = (a: number) => { const v = Math.abs(a); return v >= 2 ? "muito forte" : v >= 1.5 ? "forte" : v >= 1 ? "moderado" : v >= 0.5 ? "fraco" : "neutro"; };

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
  const phase = faseDe(anomalyC);
  // Troca automática SOMENTE quando o índice oficial cruza o limiar (±0,5°C) — nunca por previsão
  const historico = rows.slice(-12).map((r) => ({ period: `${r[0]} ${r[1]}`, anomalyC: Number(r[3]), phase: faseDe(Number(r[3])) }));
  let inicio = historico.length - 1;
  while (inicio > 0 && historico[inicio - 1].phase === phase) inicio--;
  const cicloDesde = historico[inicio]?.period ?? `${latest[0]} ${latest[1]}`;
  const anterior = inicio > 0 ? historico[inicio - 1] : null;
  const transicao = anterior
    ? `${rotulo(anterior.phase)} encerrou (último período ${anterior.period}, ONI ${anterior.anomalyC.toFixed(2)}°C) e o ciclo ${rotulo(phase)} começou em ${cicloDesde}, segundo o índice oficial ONI da NOAA CPC.`
    : null;
  const state: EnsoState = {
    period: `${latest[0]} ${latest[1]}`,
    anomalyC,
    phase,
    intensidade: intensidadeDe(anomalyC),
    cicloDesde,
    transicao,
    historico,
    source: "NOAA Climate Prediction Center",
    sourceUrl: ONI_URL,
    updatedAt: new Date().toISOString(),
  };
  cached = { expiresAt: Date.now() + CACHE_MS, state };
  return state;
}