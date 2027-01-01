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

export interface AprendizadoGlobo { amostras: number; tempMedia: number; ventoMedioKmh: number; anomalias: number; qualidade: number; tendenciaC: number; risco: number; rotulo: string; atualizadoEm: string }
/** ML leve com memória: aprende com cada grade enviada ao globo (snapshots no aparelho),
 *  compara com a média aprendida e estima tendência/risco. Estatística, não previsão oficial. */
export function aprenderComDadosGlobo(pontos: Array<PontoTemp & { windSpeedKmh?: number }>): AprendizadoGlobo | null {
  const validos = pontos.filter((p) => Number.isFinite(p.temperatureC) && p.temperatureC >= -90 && p.temperatureC <= 60 && Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180);
  if (validos.length < 24) return null; // self-healing: dado quebrado não entra no aprendizado
  const tempMedia = validos.reduce((s, p) => s + p.temperatureC, 0) / validos.length;
  const ventoMedioKmh = validos.reduce((s, p) => s + (p.windSpeedKmh ?? 0), 0) / validos.length;
  const anomalias = detectarAnomalias(validos).length;
  const qualidade = qualidadeDados(validos).nota;
  let hist: Array<{ t: number; tempMedia: number }> = [];
  try { hist = JSON.parse(localStorage.getItem("rua-globo-ml-v1") ?? "[]"); } catch { hist = []; }
  const agora = Date.now();
  if (!hist.length || agora - hist[hist.length - 1].t > 10 * 60 * 1000) { hist = [...hist.slice(-47), { t: agora, tempMedia }]; try { localStorage.setItem("rua-globo-ml-v1", JSON.stringify(hist)); } catch { /* ok */ } }
  const mediaAprendida = hist.reduce((s, h) => s + h.tempMedia, 0) / hist.length;
  const tendenciaC = Number((tempMedia - mediaAprendida).toFixed(2));
  const risco = Math.min(100, Math.round(anomalias * 6 + Math.max(0, tendenciaC) * 10 + (100 - qualidade) * 0.3));
  return { amostras: hist.length, tempMedia: Number(tempMedia.toFixed(1)), ventoMedioKmh: Number(ventoMedioKmh.toFixed(0)), anomalias, qualidade, tendenciaC, risco, rotulo: risco >= 60 ? "atenção alta" : risco >= 30 ? "monitorar" : "estável", atualizadoEm: new Date().toISOString() };
}
