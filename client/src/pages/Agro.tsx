/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Agro.tsx
 * O que é: Aba Agro: cultura por vez, época exata, janela de plantio, colheita estimada, calendário e tabela geral.
 * ✅ PODE ALTERAR culturas/meses com fonte; ⚠️ manter aviso que é estimativa.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, CloudRain, MapPin, Sprout, Thermometer } from "lucide-react";
import BottomNav from "@/components/BottomNav";

// Culturas: conhecimento agronômico geral (faixas Embrapa) — orientação, não garantia.
type Cultura = { icone: string; id: string; nome: string; foto: string; tempMin: number; tempMax: number; chuvaMin10d: number; chuvaCiclo: string; ciclo: string; meses: number[]; cicloDias: [number, number]; risco: string };
const CULTURAS: Cultura[] = [
  { icone: "🌽", id: "milho", nome: "Milho", foto: "/agro/milho.webp", tempMin: 20, tempMax: 30, chuvaMin10d: 25, chuvaCiclo: "400–600 mm no ciclo", ciclo: "90–120 dias", meses: [10, 11, 0, 1], cicloDias: [90, 120], risco: "Seca na floração derruba a produção." },
  { icone: "🫘", id: "feijao", nome: "Feijão", foto: "/agro/horta.webp", tempMin: 18, tempMax: 28, chuvaMin10d: 20, chuvaCiclo: "300–450 mm no ciclo", ciclo: "70–90 dias", meses: [10, 11, 0, 3, 4], cicloDias: [70, 90], risco: "Excesso de chuva apodrece a raiz." },
  { icone: "🌿", id: "mandioca", nome: "Mandioca", foto: "/agro/horta.webp", tempMin: 20, tempMax: 32, chuvaMin10d: 15, chuvaCiclo: "500–800 mm no ciclo", ciclo: "10–14 meses", meses: [9, 10, 11, 0, 1, 2], cicloDias: [300, 420], risco: "Solo encharcado apodrece a maniva." },
  { icone: "☕", id: "cafe", nome: "Café", foto: "/agro/cafe.webp", tempMin: 18, tempMax: 26, chuvaMin10d: 25, chuvaCiclo: "1.200–1.800 mm/ano", ciclo: "perene, colheita anual", meses: [10, 11, 0], cicloDias: [240, 300], risco: "Geada e calor acima de 30°C prejudicam." },
  { icone: "🍌", id: "banana", nome: "Banana", foto: "/agro/banana.webp", tempMin: 22, tempMax: 32, chuvaMin10d: 35, chuvaCiclo: "1.200 mm+/ano, sem seca longa", ciclo: "12–15 meses", meses: [9, 10, 11, 0, 1, 2], cicloDias: [360, 450], risco: "Seca e frio travam o cacho." },
  { icone: "🌵", id: "palma", nome: "Palma forrageira", foto: "/agro/horta.webp", tempMin: 20, tempMax: 35, chuvaMin10d: 5, chuvaCiclo: "300–600 mm/ano, aguenta seca", ciclo: "perene", meses: [8, 9, 10, 11], cicloDias: [180, 240], risco: "Excesso de água apodrece a raquete." },
  { icone: "🌱", id: "capim", nome: "Capim / pastagem", foto: "/agro/milho.webp", tempMin: 20, tempMax: 32, chuvaMin10d: 25, chuvaCiclo: "600 mm+/ano", ciclo: "perene", meses: [10, 11, 0, 1], cicloDias: [60, 90], risco: "Plantio sem chuva = semente perdida." },
  { icone: "🍅", id: "tomate", nome: "Tomate", foto: "/agro/horta.webp", tempMin: 18, tempMax: 28, chuvaMin10d: 15, chuvaCiclo: "400–600 mm, irrigação ajuda", ciclo: "90–120 dias", meses: [2, 3, 4, 7, 8], cicloDias: [90, 120], risco: "Chuva forte traz doença na folha." },
  { icone: "🧅", id: "cebola", nome: "Cebola", foto: "/agro/horta.webp", tempMin: 15, tempMax: 26, chuvaMin10d: 15, chuvaCiclo: "350–500 mm no ciclo", ciclo: "120–150 dias", meses: [2, 3, 4], cicloDias: [120, 150], risco: "Calor forte forma bulbo pequeno." },
  { icone: "🎃", id: "abobora", nome: "Abóbora", foto: "/agro/horta.webp", tempMin: 20, tempMax: 32, chuvaMin10d: 20, chuvaCiclo: "400–600 mm no ciclo", ciclo: "90–120 dias", meses: [9, 10, 11, 0, 1], cicloDias: [90, 120], risco: "Geada mata a planta nova." },
];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
type Local = { nome: string; lat: number; lng: number };
type Clima = { tempAgora: number; chuva10d: number; chuva16d: number; tempMedia10d: number; max10d: number; min10d: number; mensal: { temp: number; chuva: number }[] };

async function buscarClima(lat: number, lng: number): Promise<Clima> {
  try { const r = await fetch(`/api/agro-clima?lat=${lat}&lng=${lng}`, { credentials: "include" }); if (r.ok) return await r.json(); } catch { /* cai pro direto */ }
  const f = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=16&timezone=auto`)).json();
  const soma = (a: number[], n: number) => a.slice(0, n).reduce((s, v) => s + (v || 0), 0);
  const medias = f.daily.temperature_2m_max.map((mx: number, i: number) => (mx + f.daily.temperature_2m_min[i]) / 2);
  const ano = new Date().getFullYear();
  let mensal = MESES.map(() => ({ temp: 0, chuva: 0 }));
  try {
    const a = await (await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${ano - 10}-01-01&end_date=${ano - 1}-12-31&daily=temperature_2m_mean,precipitation_sum&timezone=auto`)).json();
    const acc = MESES.map(() => ({ t: 0, c: 0, n: 0 }));
    a.daily.time.forEach((d: string, i: number) => { const m = +d.slice(5, 7) - 1; acc[m].t += a.daily.temperature_2m_mean[i] || 0; acc[m].c += a.daily.precipitation_sum[i] || 0; acc[m].n++; });
    mensal = acc.map((x) => ({ temp: x.n ? x.t / x.n : 0, chuva: x.n ? x.c / 10 : 0 }));
  } catch { /* histórico opcional */ }
  return { tempAgora: f.current.temperature_2m, chuva10d: soma(f.daily.precipitation_sum, 10), chuva16d: soma(f.daily.precipitation_sum, 16), tempMedia10d: soma(medias, 10) / 10, max10d: Math.max(...f.daily.temperature_2m_max.slice(0, 10)), min10d: Math.min(...f.daily.temperature_2m_min.slice(0, 10)), mensal };
}

function avaliar(c: Cultura, clima: Clima) {
  const mes = new Date().getMonth();
  const motivos: string[] = []; let score = 0;
  const tempOk = clima.tempMedia10d >= c.tempMin && clima.tempMedia10d <= c.tempMax;
  if (tempOk) { score += 40; motivos.push(`Temperatura média prevista ${clima.tempMedia10d.toFixed(0)}°C, dentro do ideal (${c.tempMin}–${c.tempMax}°C).`); }
  else motivos.push(`Temperatura média prevista ${clima.tempMedia10d.toFixed(0)}°C, fora do ideal (${c.tempMin}–${c.tempMax}°C).`);
  if (clima.chuva10d >= c.chuvaMin10d) { score += 40; motivos.push(`Chuva prevista ${clima.chuva10d.toFixed(0)} mm em 10 dias — suficiente pra germinar.`); }
  else if (clima.chuva16d >= c.chuvaMin10d) { score += 22; motivos.push(`Pouca chuva nos 10 dias (${clima.chuva10d.toFixed(0)} mm), mas vem ${clima.chuva16d.toFixed(0)} mm em 16 dias.`); }
  else motivos.push(`Só ${clima.chuva16d.toFixed(0)} mm previstos em 16 dias — risco de seca no plantio.`);
  if (c.meses.includes(mes)) { score += 20; motivos.push("Mês dentro da época típica de plantio."); }
  else motivos.push(`Fora da época típica (${c.meses.map((m) => MESES[m]).join(", ")}).`);
  const selo = score >= 75 ? "PLANTAR AGORA" : score >= 45 ? "ESPERAR CHUVA" : "FORA DE ÉPOCA";
  return { score, selo, motivos };
}

function corMes(c: Cultura, clima: Clima, m: number) {
  const h = clima.mensal[m];
  if (c.meses.includes(m) && h.temp >= c.tempMin - 2 && h.temp <= c.tempMax + 2) return "bom";
  if (c.meses.includes(m) || (h.chuva >= 60 && h.temp >= c.tempMin - 3)) return "medio";
  return "ruim";
}


const MESES_L = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
function epocaNomeada(c: Cultura) {
  const ms=[...c.meses].sort((a,b)=>a-b); const faixas: string[]=[]; let ini=ms[0], ant=ms[0];
  const cap=(x:string)=>x[0].toUpperCase()+x.slice(1,3);
  for (const m of ms.slice(1)) { if (m===ant+1) { ant=m; continue; } faixas.push(ini===ant?cap(MESES_L[ini]):`${cap(MESES_L[ini])}–${cap(MESES_L[ant])}`); ini=ant=m; }
  faixas.push(ini===ant?cap(MESES_L[ini]):`${cap(MESES_L[ini])}–${cap(MESES_L[ant])}`);
  // junta faixa que cruza o ano (nov-dez + jan-fev)
  if (faixas.length>1 && ms.includes(11) && ms.includes(0)) { const primeira=faixas.shift()!; const ultima=faixas.pop()!; faixas.push(`${ultima.split("–")[0]}–${primeira.split("–").pop()}`); }
  return faixas.join(" e ");
}
function fmtData(d: Date) { return d.toLocaleDateString("pt-BR",{day:"numeric",month:"short"}); }
function janelaExata(c: Cultura, clima: Clima, selo: string) {
  const hoje=new Date(); const mes=hoje.getMonth();
  if (selo==="PLANTAR AGORA") {
    let fimMes=mes; while (c.meses.includes((fimMes+1)%12) && fimMes<mes+11) fimMes++;
    const fim=new Date(hoje.getFullYear(), fimMes+1, 0);
    return `Janela aberta: plante de hoje até ${fmtData(fim)} — chuva e temperatura do local estão a favor.`;
  }
  for (let i=1;i<=12;i++) { const m=(mes+i)%12; if (corMes(c,clima,m)==="bom") { const ini=new Date(hoje.getFullYear(), mes+i, 1); return `Melhor janela: a partir de ${MESES_L[m]} (${fmtData(ini)}), quando época, chuva histórica (${clima.mensal[m].chuva.toFixed(0)} mm) e temperatura (${clima.mensal[m].temp.toFixed(0)}°C) se alinham aqui.`; } }
  return "Sem janela boa nos próximos 12 meses neste local — considere irrigação ou outra cultura.";
}
function colheita(c: Cultura) {
  const hoje=new Date(); const a=new Date(hoje.getTime()+c.cicloDias[0]*864e5); const b=new Date(hoje.getTime()+c.cicloDias[1]*864e5);
  return `Se plantar hoje, colheita estimada entre ${fmtData(a)} e ${fmtData(b)} (ciclo ${c.ciclo}).`;
}

export default function Agro() {
  const [local, setLocal] = useState<Local>({ nome: "Souto Soares • BA", lat: -11.72, lng: -41.62 });
  const [clima, setClima] = useState<Clima | null>(null);
  const [cultura, setCultura] = useState(CULTURAS[0]);
  const [verTodas, setVerTodas] = useState(false); const [cidade, setCidade] = useState(""); const [erro, setErro] = useState("");
  useEffect(() => { setClima(null); buscarClima(local.lat, local.lng).then(setClima).catch(() => setErro("Não consegui buscar o clima agora. Tenta de novo.")); }, [local]);
  const gps = () => navigator.geolocation?.getCurrentPosition(async (p) => {
    const { latitude: lat, longitude: lng } = p.coords;
    let nome = "Minha localização";
    try { const r = await (await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=pt`)).json(); nome = `${r.city || r.locality || nome} • ${r.principalSubdivisionCode?.split("-")[1] || ""}`; } catch { /* mantém */ }
    setLocal({ nome, lat, lng });
  }, () => setErro("GPS negado — busca sua cidade abaixo."), { enableHighAccuracy: true, timeout: 10000 });
  const buscarCidade = async () => {
    const r = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cidade)}&count=1&language=pt&countryCode=BR`)).json();
    const g = r.results?.[0]; if (!g) { setErro("Cidade não encontrada."); return; }
    setErro(""); setLocal({ nome: `${g.name} • ${g.admin1 || ""}`, lat: g.latitude, lng: g.longitude });
  };
  const av = useMemo(() => (clima ? avaliar(cultura, clima) : null), [clima, cultura]);
  const alertas = clima ? [
    clima.max10d >= 38 ? `🔥 Onda de calor: até ${clima.max10d.toFixed(0)}°C nos próximos 10 dias.` : "",
    clima.chuva16d < 5 ? "🏜 Seca: quase sem chuva prevista em 16 dias." : "",
    clima.chuva10d >= 100 ? `🌧 Chuva forte: ${clima.chuva10d.toFixed(0)} mm em 10 dias — cuidado com encharcamento.` : "",
    clima.min10d <= 5 ? `🥶 Frio forte: mínima de ${clima.min10d.toFixed(0)}°C — risco de geada.` : "",
  ].filter(Boolean) : [];
  return (
    <main className="com-wrap">
      <header className="com-head"><button className="com-voltar" onClick={() => history.back()} aria-label="Voltar"><ChevronLeft /></button><h1>AGRO</h1></header>
      <p className="agro-sub">PLANTE NA ÉPOCA CERTA</p>
      <section className="com-card agro-local">
        <MapPin aria-hidden />
        <div className="com-info"><h2>{local.nome}</h2>
          {clima ? <p><Thermometer size={14} /> {clima.tempAgora.toFixed(0)}°C agora · <CloudRain size={14} /> {clima.chuva10d.toFixed(0)} mm de chuva nos próximos 10 dias</p> : <p>Buscando clima do local…</p>}
        </div>
        <button className="com-abrir" onClick={gps}>Usar meu GPS</button>
      </section>
      <div className="agro-busca">
        <input placeholder="Ou busca sua cidade…" value={cidade} onChange={(e) => setCidade(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buscarCidade()} />
        <button className="com-abrir" onClick={buscarCidade}>Buscar</button>
      </div>
      {erro && <p className="com-erro">{erro}</p>}
      {alertas.map((a) => <p key={a} className="agro-alerta" role="alert">{a}</p>)}
      <div className="agro-selecao"><span>SELECIONE A CULTURA</span><small>uma planta por vez, época exata dela</small></div>
      <div className="agro-chips" role="tablist" aria-label="Culturas">
        {CULTURAS.map((c) => <button key={c.id} role="tab" aria-selected={c.id === cultura.id} className={c.id === cultura.id ? "on" : ""} onClick={() => setCultura(c)}><span className="agro-chip-ico">{c.icone}</span>{c.nome}</button>)}
      </div>
      {clima && av && (
        <article className="agro-card">
          <div className="agro-foto"><img src={cultura.foto} alt={cultura.nome} /><span className={`agro-selo ${av.selo === "PLANTAR AGORA" ? "ok" : av.selo === "ESPERAR CHUVA" ? "meio" : "nao"}`}>{av.selo}</span></div>
          <div className="agro-info">
            <h2>{cultura.nome}</h2>
            <p className="agro-epoca">Época ideal de plantio: <b>{epocaNomeada(cultura)}</b></p>
            <p>Ideal {cultura.tempMin}–{cultura.tempMax}°C · {cultura.chuvaCiclo} · ciclo {cultura.ciclo}</p>
            <p className="agro-janela">🎯 {janelaExata(cultura, clima, av.selo)}</p>
            <p className="agro-colheita">🧺 {colheita(cultura)}</p>
            {av.motivos.map((m) => <p key={m}>• {m}</p>)}
            <p className="agro-risco">⚠ {cultura.risco}</p>
          </div>
        </article>
      )}
      {clima && (
        <section className="com-card agro-cal">
          <h2><Sprout size={18} /> Época do {cultura.nome} em {local.nome}</h2><p className="agro-legenda"><span className="lg bom">●</span> ideal <span className="lg medio">●</span> possível <span className="lg ruim">●</span> evitar · mês atual com borda ciano</p>
          <div className="agro-meses">
            {MESES.map((nome, m) => {
              const h = clima.mensal[m];
              return <div key={nome} className={`agro-mes ${corMes(cultura, clima, m)} ${m === new Date().getMonth() ? "atual" : ""}`} title={`${nome}: ${h.temp.toFixed(0)}°C média, ${h.chuva.toFixed(0)} mm/mês (histórico 10 anos)`}><b>{nome}</b><small>{h.chuva.toFixed(0)}mm</small></div>;
            })}
          </div>
          <small>Verde = época boa · amarelo = dá com cuidado · vermelho = evitar. Chuva média histórica de 10 anos (Open-Meteo).</small>
        </section>
      )}
      {clima && (
        <section className="com-card agro-cal">
          <button className="agro-vertodas" aria-expanded={verTodas} onClick={() => setVerTodas(!verTodas)}>{verTodas ? "Ocultar tabela de todas as culturas ▲" : "Ver tabela de todas as culturas ▼"}</button>
          {verTodas && (<>
          <h2><Sprout size={18} /> Todas as culturas em {local.nome}</h2>
          <small>Toque numa cultura pra ver os detalhes dela. Verde = época boa · amarelo = dá com cuidado · vermelho = evitar.</small>
          <div className="agro-grade-wrap">
            <table className="agro-grade">
              <thead><tr><th>Cultura</th>{MESES.map((n, m) => <th key={n} className={m === new Date().getMonth() ? "atual" : ""}>{n[0].toUpperCase()}</th>)}</tr></thead>
              <tbody>
                {CULTURAS.map((c) => (
                  <tr key={c.id} className={c.id === cultura.id ? "on" : ""} onClick={() => setCultura(c)}>
                    <th><button onClick={() => setCultura(c)}><span className="agro-chip-ico">{c.icone}</span>{c.nome}</button></th>
                    {MESES.map((n, m) => <td key={n} className={`${corMes(c, clima, m)} ${m === new Date().getMonth() ? "atual" : ""}`} title={`${c.nome} em ${n}`}>●</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>)}
        </section>
      )}
      <p className="com-vazio">Orientação pra ajudar a decidir: previsão de chuva vale até 16 dias (Open-Meteo); o calendário usa histórico do local e faixas gerais de cultivo. Não é garantia de colheita — confira seu solo e, se puder, a Emater/Embrapa da região.</p>
      <BottomNav />
    </main>
  );
}
