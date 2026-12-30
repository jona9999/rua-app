/**
 * EXPLICAÇÃO DIDÁTICA — server/agro.ts
 * O que é: Clima do Agro: temperatura, chuva 10/16 dias e histórico mensal (Open-Meteo, cache).
 * ⚠️ CUIDADO: previsão tem limite; mostrar como estimativa.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
// AGRO: clima p/ plantio via Open-Meteo (previsão 16d + histórico 10 anos), cache por grade ~11km.
const cache = new Map<string, { at: number; data: unknown }>();
export async function fetchAgroClima(lat: number, lng: number) {
  const key = `${lat.toFixed(1)},${lng.toFixed(1)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 3 * 3600e3) return hit.data;
  const f = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=16&timezone=auto`)).json() as any;
  if (!f?.daily) throw new Error("open-meteo sem dados");
  const soma = (a: number[], n: number) => a.slice(0, n).reduce((s, v) => s + (v || 0), 0);
  const medias = f.daily.temperature_2m_max.map((mx: number, i: number) => (mx + f.daily.temperature_2m_min[i]) / 2);
  let mensal = Array.from({ length: 12 }, () => ({ temp: 0, chuva: 0 }));
  try {
    const ano = new Date().getFullYear();
    const a = await (await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${ano - 10}-01-01&end_date=${ano - 1}-12-31&daily=temperature_2m_mean,precipitation_sum&timezone=auto`)).json() as any;
    const acc = Array.from({ length: 12 }, () => ({ t: 0, c: 0, n: 0 }));
    a.daily.time.forEach((d: string, i: number) => { const m = +d.slice(5, 7) - 1; acc[m].t += a.daily.temperature_2m_mean[i] || 0; acc[m].c += a.daily.precipitation_sum[i] || 0; acc[m].n++; });
    mensal = acc.map((x) => ({ temp: x.n ? x.t / x.n : 0, chuva: x.c / 10 }));
  } catch { /* histórico opcional */ }
  const data = {
    tempAgora: f.current.temperature_2m, chuva10d: soma(f.daily.precipitation_sum, 10), chuva16d: soma(f.daily.precipitation_sum, 16),
    tempMedia10d: soma(medias, 10) / 10, max10d: Math.max(...f.daily.temperature_2m_max.slice(0, 10)),
    min10d: Math.min(...f.daily.temperature_2m_min.slice(0, 10)), mensal, fonte: "Open-Meteo (previsão 16 dias + histórico 10 anos)",
  };
  cache.set(key, { at: Date.now(), data });
  return data;
}
