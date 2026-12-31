/**
 * EXPLICAÇÃO DIDÁTICA — client/src/lib/globoML.ts
 * O que é: ML leve e honesto do globo: estatística robusta (mediana/MAD) pra detectar
 * anomalia térmica e avaliar qualidade dos dados. NÃO é rede neural treinando sozinha.
 * ✅ PODE ALTERAR: limiares. ⚠️ CUIDADO: anomalia ≠ alerta oficial.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
export interface PontoTemp { latitude: number; longitude: number; temperatureC: number }
export interface Anomalia extends PontoTemp { z: number; tipo: "calor-extremo" | "frio-extremo" | "fora-do-padrao" }

const mediana = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

/** Detecção de anomalia por z-score robusto (mediana + MAD), roda no aparelho. */
export function detectarAnomalias(pontos: PontoTemp[], limiarZ = 3.5): Anomalia[] {
  if (pontos.length < 24) return [];
  const temps = pontos.map((p) => p.temperatureC).filter(Number.isFinite);
  const med = mediana(temps);
  const mad = mediana(temps.map((t) => Math.abs(t - med))) || 1;
  return pontos.flatMap((p) => {
    const z = 0.6745 * (p.temperatureC - med) / mad;
    if (Math.abs(z) < limiarZ && p.temperatureC < 40 && p.temperatureC > -35) return [];
    return [{ ...p, z: Number(z.toFixed(2)), tipo: p.temperatureC >= 40 ? "calor-extremo" as const : p.temperatureC <= -35 ? "frio-extremo" as const : "fora-do-padrao" as const }];
  }).sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, 12);
}

/** Qualidade dos dados 0–100: cobertura, valores válidos e faixa física plausível. */
export function qualidadeDados(pontos: PontoTemp[], esperado = 576): { nota: number; rotulo: string } {
  if (!pontos.length) return { nota: 0, rotulo: "sem dados" };
  const validos = pontos.filter((p) => Number.isFinite(p.temperatureC) && p.temperatureC >= -90 && p.temperatureC <= 60).length;
  const nota = Math.round(100 * (0.6 * Math.min(1, pontos.length / esperado) + 0.4 * (validos / pontos.length)));
  return { nota, rotulo: nota >= 90 ? "excelente" : nota >= 70 ? "boa" : nota >= 40 ? "parcial" : "baixa" };
}
