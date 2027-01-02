/**
 * EXPLICAÇÃO DIDÁTICA — server/mundo.ts
 * O que é: Agente Mundo + RAG + serviço (SaaS interno) da R.U.A. (Jon 02/01/2027).
 * Atualiza SOZINHO, em ciclo, desastres, guerras, fome, vulnerabilidades sociais,
 * crises humanitárias, clima e política mundial a partir de fontes públicas reais,
 * e entrega tudo unificado pro feed e pro globo.
 * Fontes: GDACS/USGS/NOAA NHC (desastres), GDELT Project (notícias do mundo,
 * sem chave), Google Notícias RSS (fonte original sempre), Banco Mundial
 * (fome/pobreza/água/eletricidade), NOAA CPC ENSO. ReliefWeb (ONU/OCHA) só
 * entra com RELIEFWEB_APPNAME aprovado — sem credencial, fica "aguardando",
 * nunca fingido. ⚠️ Notícia não é alerta oficial nem dado sigiloso/classificado;
 * coordenada de notícia é aproximada (país citado) e rotulada; sem local citado,
 * sem ponto no globo. SaaS honesto: serviço + API de leitura; cobrança e
 * multi-tenant ainda NÃO existem.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { fetchGlobalHazards } from "./global-hazards";
import { fetchGlobalVulnerabilities } from "./global-vulnerabilities";
import { fetchEnsoState } from "./enso";

export type CategoriaMundo = "desastre" | "guerra" | "fome" | "vulnerabilidade" | "humanitario" | "clima" | "politica" | "mundo";
export type NivelMundo = "critical" | "high" | "medium" | "low" | "normal";

export interface EventoMundo {
  id: string;
  categoria: CategoriaMundo;
  titulo: string;
  mensagem: string;
  nivel: NivelMundo;
  fonte: string;
  fonteUrl: string | null;
  local: string | null;
  lat: number | null;
  lng: number | null;
  precisaoLocal: "exata" | "aproximada-pais" | "sem-local";
  observadoEm: string;
  atualizadoEm: string;
  confianca: number; // 0-100: oficial > indicador > notícia
}

export interface FonteMundo {
  id: string; nome: string; ok: boolean; itens: number;
  ultimoSucesso: string | null; detalhe: string;
}

export interface MundoData {
  servico: string;
  atualizadoEm: string;
  proximoCicloEm: string;
  cicloMinutos: number;
  agente: { nome: string; ciclos: number; novosNoUltimoCiclo: number; iniciadoEm: string };
  contagens: Record<string, number>;
  fontes: FonteMundo[];
  eventos: EventoMundo[];
  aviso: string;
}

const CICLO_MS = 5 * 60 * 1000;
const PESO: Record<NivelMundo, number> = { critical: 5, high: 4, medium: 3, low: 2, normal: 1 };
let cache: { expira: number; data: MundoData } | null = null;
let emVoo: Promise<MundoData> | null = null;
let idsConhecidos = new Set<string>();
let ciclos = 0;
const iniciadoEm = new Date().toISOString();
const ultimoSucesso: Record<string, string> = {};

// País/região citado no título -> centro aproximado (rotulado aproximada-pais).
const LUGARES: Array<[RegExp, string, number, number]> = [
  [/ucr[âa]nia|ukraine|kiev|kyiv/i, "Ucrânia", 48.4, 31.2], [/r[úu]ssia|russia|moscou|moscow/i, "Rússia", 55.8, 37.6],
  [/gaza|palestina|palestin/i, "Gaza/Palestina", 31.4, 34.4], [/israel/i, "Israel", 31.0, 34.9],
  [/l[íi]bano|lebanon|beirute/i, "Líbano", 33.9, 35.9], [/s[íi]ria|syria/i, "Síria", 35.0, 38.0],
  [/ir[ãa]|iran|teer[ãa]/i, "Irã", 32.4, 53.7], [/iraque|iraq/i, "Iraque", 33.2, 43.7],
  [/i[êe]men|yemen/i, "Iêmen", 15.6, 47.6], [/sud[ãa]o do sul|south sudan/i, "Sudão do Sul", 6.9, 31.3],
  [/sud[ãa]o|sudan|cartum|khartoum/i, "Sudão", 15.6, 32.5], [/som[áa]lia|somalia/i, "Somália", 5.2, 46.2],
  [/eti[óo]pia|ethiopia/i, "Etiópia", 9.1, 40.5], [/mianmar|myanmar|birmania/i, "Mianmar", 21.9, 95.9],
  [/afeganist[ãa]o|afghanistan/i, "Afeganistão", 33.9, 67.7], [/paquist[ãa]o|pakistan/i, "Paquistão", 30.4, 69.3],
  [/[íi]ndia|india/i, "Índia", 21.1, 78.0], [/china|pequim|beijing/i, "China", 35.0, 104.9],
  [/taiwan/i, "Taiwan", 23.7, 121.0], [/coreia do norte|north korea/i, "Coreia do Norte", 40.3, 127.5],
  [/coreia do sul|south korea/i, "Coreia do Sul", 36.4, 127.9], [/jap[ãa]o|japan/i, "Japão", 36.2, 138.3],
  [/filipinas|philippines/i, "Filipinas", 12.9, 121.8], [/indon[ée]sia|indonesia/i, "Indonésia", -2.2, 118.0],
  [/haiti/i, "Haiti", 18.9, -72.3], [/cuba/i, "Cuba", 21.5, -78.5], [/venezuela/i, "Venezuela", 7.1, -66.2],
  [/col[ôo]mbia|colombia/i, "Colômbia", 4.6, -74.1], [/m[ée]xico|mexico/i, "México", 23.6, -102.6],
  [/estados unidos|eua\b|united states|washington/i, "Estados Unidos", 39.8, -98.6],
  [/brasil|brazil/i, "Brasil", -14.2, -51.9], [/argentina/i, "Argentina", -38.4, -63.6],
  [/chile/i, "Chile", -33.4, -70.7], [/peru/i, "Peru", -9.2, -75.0], [/bol[íi]via|bolivia/i, "Bolívia", -17.1, -64.9],
  [/nig[ée]ria|nigeria/i, "Nigéria", 9.1, 8.7], [/mali/i, "Mali", 17.6, -2.0], [/n[íi]ger\b|niger\b/i, "Níger", 17.6, 8.1],
  [/burkina/i, "Burkina Faso", 12.2, -1.7], [/chade|chad/i, "Chade", 15.5, 18.7],
  [/congo|rdc\b/i, "RD Congo", -2.9, 23.6], [/mo[çc]ambique|mozambique/i, "Moçambique", -17.3, 35.5],
  [/angola/i, "Angola", -12.5, 17.9], [/qu[êe]nia|kenya/i, "Quênia", 0.5, 37.9],
  [/turquia|turkey|t[üu]rkiye/i, "Turquia", 38.9, 35.2], [/gr[ée]cia|greece/i, "Grécia", 39.1, 21.8],
  [/espanha|spain/i, "Espanha", 40.2, -3.6], [/portugal/i, "Portugal", 39.6, -8.0],
  [/fran[çc]a|france/i, "França", 46.6, 2.5], [/alemanha|germany/i, "Alemanha", 51.1, 10.4],
  [/reino unido|inglaterra|united kingdom|londres|london/i, "Reino Unido", 54.0, -2.5],
  [/pol[ôo]nia|poland/i, "Polônia", 51.9, 19.1], [/[áa]frica do sul|south africa/i, "África do Sul", -29.0, 25.0],
  [/austr[áa]lia|australia/i, "Austrália", -25.3, 133.8], [/canad[áa]/i, "Canadá", 57.1, -101.3],
  [/bangladesh/i, "Bangladesh", 23.7, 90.4], [/nepal/i, "Nepal", 28.4, 84.1],
  [/sri lanka/i, "Sri Lanka", 7.9, 80.8], [/vietn[ãa]|vietnam/i, "Vietnã", 14.1, 108.3],
  [/mar vermelho|red sea/i, "Mar Vermelho", 20.0, 38.5], [/[áa]rtico|arctic/i, "Ártico", 78.0, 15.0],
  [/ant[áa]rtida|antarctica/i, "Antártida", -82.0, 0.0], [/sahel/i, "Sahel", 15.0, 0.0],
];

function localizar(texto: string) {
  for (const [re, nome, lat, lng] of LUGARES) if (re.test(texto)) return { local: nome, lat, lng };
  return null;
}

function classificar(texto: string, padrao: CategoriaMundo): CategoriaMundo {
  const t = texto.toLowerCase();
  if (/fome|inseguran[çc]a alimentar|desnutri|hunger|famine|starvation|food insecurity|malnutrition/.test(t)) return "fome";
  if (/guerra|bombardeio|m[íi]ssil|ataque militar|invas[ãa]o|conflito armado|war\b|airstrike|missile|shelling|armed conflict/.test(t)) return "guerra";
  if (/refugiad|deslocad|crise humanit|ajuda humanit|refugee|displaced|humanitarian/.test(t)) return "humanitario";
  if (/terremoto|furac[ãa]o|ciclone|enchente|inunda|inc[êe]ndio florestal|vulc[ãa]o|tsunami|earthquake|hurricane|flood|wildfire|volcano|drought|seca\b/.test(t)) return "desastre";
  if (/pobreza|vulnerabilidade|sem [áa]gua|sem energia|saneamento|poverty|vulnerable/.test(t)) return "vulnerabilidade";
  if (/onda de calor|calor extremo|el ni[ñn]o|la ni[ñn]a|clima|heatwave|climate/.test(t)) return "clima";
  if (/brics|otan|nato|san[çc][õo]es|sanctions|golpe|elei[çc]/.test(t)) return "politica";
  return padrao;
}

function nivelNoticia(texto: string, categoria: CategoriaMundo): NivelMundo {
  const t = texto.toLowerCase();
  if (/mortos|mortes|killed|deaths|cat[áa]strofe|catastrophe|emerg[êe]ncia|emergency/.test(t)) return "high";
  if (categoria === "guerra" || categoria === "fome") return "medium";
  return "normal";
}

const limpar = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/gi, " ").trim();
const tag = (bloco: string, nome: string) => limpar(bloco.match(new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}>`, "i"))?.[1] ?? "");

const CONSULTAS_RSS: Array<{ categoria: CategoriaMundo; rotulo: string; q: string }> = [
  { categoria: "guerra", rotulo: "guerras e conflitos", q: "guerra OR bombardeio OR míssil OR conflito armado" },
  { categoria: "fome", rotulo: "fome e alimentos", q: "fome OR insegurança alimentar OR desnutrição" },
  { categoria: "humanitario", rotulo: "crises humanitárias", q: "crise humanitária OR refugiados OR deslocados" },
  { categoria: "vulnerabilidade", rotulo: "vulnerabilidade social", q: "pobreza extrema OR vulnerabilidade social OR falta de água potável" },
  { categoria: "desastre", rotulo: "desastres no mundo", q: "terremoto OR furacão OR enchente OR incêndio florestal OR vulcão" },
  { categoria: "clima", rotulo: "clima extremo", q: "onda de calor OR seca extrema OR El Niño OR La Niña" },
  { categoria: "politica", rotulo: "política mundial e BRICS", q: "BRICS OR OTAN OR sanções OR tensão geopolítica" },
  { categoria: "mundo", rotulo: "acontecimentos mundiais", q: "crise mundial OR emergência global OR alerta mundial" },
];

async function buscarRss(): Promise<EventoMundo[]> {
  const agora = new Date().toISOString();
  const lotes = await Promise.allSettled(CONSULTAS_RSS.map(async (c) => {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(c.q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
    const r = await fetch(url, { headers: { "User-Agent": "RUA-AgenteMundo/1.0" }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error(`RSS ${r.status}`);
    const xml = await r.text();
    return (xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) ?? []).slice(0, 6).flatMap((bloco): EventoMundo[] => {
      const titulo = tag(bloco, "title"), link = tag(bloco, "link"), desc = tag(bloco, "description"), pub = tag(bloco, "pubDate");
      const fonteOriginal = limpar(bloco.match(/<source(?:\s[^>]*)?>([\s\S]*?)<\/source>/i)?.[1] ?? "") || "Google Notícias";
      if (!titulo || !link) return [];
      const categoria = classificar(`${titulo} ${desc}`, c.categoria);
      const lugar = localizar(`${titulo} ${desc}`);
      return [{
        id: `rss:${link}`, categoria, titulo,
        mensagem: `${desc.slice(0, 240)}${desc.length > 240 ? "…" : ""} Notícia com fonte original — leia a publicação para o contexto completo; não é alerta oficial.`.trim(),
        nivel: nivelNoticia(`${titulo} ${desc}`, categoria),
        fonte: `${fonteOriginal} · via Google Notícias (${c.rotulo})`, fonteUrl: link,
        local: lugar?.local ?? "Mundo", lat: lugar?.lat ?? null, lng: lugar?.lng ?? null,
        precisaoLocal: lugar ? "aproximada-pais" : "sem-local",
        observadoEm: pub && !Number.isNaN(Date.parse(pub)) ? new Date(pub).toISOString() : agora,
        atualizadoEm: agora, confianca: 70,
      }];
    });
  }));
  return lotes.flatMap((l) => l.status === "fulfilled" ? l.value : []);
}

async function buscarGdelt(): Promise<EventoMundo[]> {
  const agora = new Date().toISOString();
  const params = new URLSearchParams({
    query: "(war OR famine OR humanitarian crisis)",
    mode: "ArtList", format: "json", maxrecords: "40", timespan: "1d", sort: "datedesc",
  });
  let r = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?${params}`, {
    headers: { "User-Agent": "RUA-AgenteMundo/1.0 (contato via app R.U.A.)" }, signal: AbortSignal.timeout(15000),
  });
  if (r.status === 429) { // limite da fonte: espera e tenta 1x, sem martelar
    await new Promise((resolve) => setTimeout(resolve, 3000));
    r = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?${params}`, {
      headers: { "User-Agent": "RUA-AgenteMundo/1.0 (contato via app R.U.A.)" }, signal: AbortSignal.timeout(15000),
    });
  }
  if (!r.ok) throw new Error(`GDELT ${r.status} (limite da fonte; próximo ciclo tenta de novo)`);
  const dados = await r.json() as { articles?: Array<any> };
  const vistos = new Set<string>();
  return (dados.articles ?? []).flatMap((a): EventoMundo[] => {
    const titulo = String(a.title ?? "").trim(), link = String(a.url ?? "");
    if (!titulo || !link) return [];
    const chave = titulo.toLowerCase().slice(0, 70);
    if (vistos.has(chave)) return []; vistos.add(chave);
    const categoria = classificar(titulo, "mundo");
    const lugar = localizar(`${titulo} ${a.sourcecountry ?? ""}`);
    const bruto = String(a.seendate ?? ""); // 20270102T120000Z
    const observado = /^\d{8}T\d{6}Z$/.test(bruto)
      ? `${bruto.slice(0, 4)}-${bruto.slice(4, 6)}-${bruto.slice(6, 8)}T${bruto.slice(9, 11)}:${bruto.slice(11, 13)}:${bruto.slice(13, 15)}Z` : agora;
    return [{
      id: `gdelt:${link}`, categoria, titulo,
      mensagem: "Acontecimento mundial detectado na imprensa global (GDELT Project). Abra a fonte original para confirmar contexto — notícia não é alerta oficial nem dado sigiloso.",
      nivel: nivelNoticia(titulo, categoria),
      fonte: `${a.domain ?? "imprensa global"} · via GDELT Project`, fonteUrl: link,
      local: lugar?.local ?? (a.sourcecountry ? String(a.sourcecountry) : "Mundo"),
      lat: lugar?.lat ?? null, lng: lugar?.lng ?? null,
      precisaoLocal: lugar ? "aproximada-pais" : "sem-local",
      observadoEm: observado, atualizadoEm: agora, confianca: 65,
    }];
  }).slice(0, 40);
}

async function buscarDesastres(): Promise<EventoMundo[]> {
  const dados = await fetchGlobalHazards();
  return dados.events.slice(0, 140).map((e) => ({
    id: `hazard:${e.id}`, categoria: "desastre" as const,
    titulo: e.name, mensagem: `${e.description}${e.severityText ? ` · ${e.severityText}` : ""}. Alerta ${e.alertLevel}. Acompanhe o boletim da fonte para trajetória e área de impacto.`,
    nivel: e.alertLevel === "Red" ? "critical" : e.alertLevel === "Orange" ? "high" : e.alertLevel === "Yellow" ? "medium" : "low",
    fonte: e.source, fonteUrl: e.sourceUrl, local: e.country ?? "Região monitorada",
    lat: e.latitude, lng: e.longitude, precisaoLocal: "exata" as const,
    observadoEm: e.observedAt, atualizadoEm: dados.updatedAt, confianca: 100,
  }));
}

async function buscarVulnerabilidades(): Promise<EventoMundo[]> {
  const dados = await fetchGlobalVulnerabilities();
  const agora = new Date().toISOString();
  const regras = [
    { chave: "food" as const, categoria: "fome" as const, rotulo: "Subalimentação", minimo: 20, alto: 35, texto: (v: number) => `${v.toFixed(1)}% da população subalimentada` },
    { chave: "poverty" as const, categoria: "vulnerabilidade" as const, rotulo: "Pobreza extrema", minimo: 40, alto: 65, texto: (v: number) => `${v.toFixed(1)}% em pobreza extrema (US$ 3/dia)` },
    { chave: "water" as const, categoria: "vulnerabilidade" as const, rotulo: "Água potável básica", minimo: 0, alto: 0, texto: (v: number) => `só ${v.toFixed(1)}% com acesso a água potável básica` },
    { chave: "infrastructure" as const, categoria: "vulnerabilidade" as const, rotulo: "Eletricidade", minimo: 0, alto: 0, texto: (v: number) => `só ${v.toFixed(1)}% com acesso à eletricidade` },
  ];
  const eventos: EventoMundo[] = [];
  for (const regra of regras) {
    const paises = dados.countries
      .filter((p) => { const m = p[regra.chave]; if (!m) return false; return regra.minimo ? m.value >= regra.minimo : m.value <= 60; })
      .sort((a, b) => regra.minimo ? b[regra.chave]!.value - a[regra.chave]!.value : a[regra.chave]!.value - b[regra.chave]!.value)
      .slice(0, 12);
    for (const p of paises) {
      const m = p[regra.chave]!;
      eventos.push({
        id: `wb:${regra.chave}:${p.iso3}:${m.year}`, categoria: regra.categoria,
        titulo: `${regra.rotulo} · ${p.name}`,
        mensagem: `${regra.texto(m.value)} (última observação disponível: ${m.year}). Indicador estrutural do Banco Mundial — não é acontecimento de hoje nem alerta oficial.`,
        nivel: (regra.minimo ? m.value >= regra.alto : m.value <= 35) ? "high" : "medium",
        fonte: "Banco Mundial · World Bank Open Data", fonteUrl: dados.indicators[regra.chave].url,
        local: p.name, lat: p.latitude, lng: p.longitude, precisaoLocal: "aproximada-pais",
        observadoEm: `${m.year}-01-01T00:00:00Z`, atualizadoEm: agora, confianca: 95,
      });
    }
  }
  return eventos;
}

async function buscarEnso(): Promise<EventoMundo[]> {
  const e: any = await fetchEnsoState();
  if (!e || e.phase === "neutral") return [];
  const nome = e.phase === "el_nino_signal" ? "El Niño" : "La Niña";
  return [{
    id: `enso:${e.period}:${e.phase}`, categoria: "clima",
    titulo: `${nome} ${e.intensidade ?? ""} · ONI ${e.anomalyC >= 0 ? "+" : ""}${Number(e.anomalyC).toFixed(2)}°C (${e.period})`,
    mensagem: `Ciclo oficial NOAA CPC${e.cicloDesde ? ` desde ${e.cicloDesde}` : ""}. Troca de ciclo só quando o índice mensal cruzar ±0,5°C — sem previsão disfarçada de fato.`,
    nivel: Math.abs(e.anomalyC) >= 1.5 ? "high" : "medium",
    fonte: "NOAA CPC · índice ONI mensal", fonteUrl: "https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/ensostuff/ONI_v5.php",
    local: "Pacífico equatorial · Niño 3.4", lat: 0, lng: -145, precisaoLocal: "aproximada-pais",
    observadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), confianca: 100,
  }];
}

async function buscarReliefWeb(): Promise<EventoMundo[]> {
  const appname = process.env.RELIEFWEB_APPNAME;
  if (!appname) throw new Error("aguardando appname aprovado da ReliefWeb (ONU/OCHA)");
  const r = await fetch(`https://api.reliefweb.int/v2/reports?appname=${encodeURIComponent(appname)}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ limit: 30, sort: ["date:desc"], fields: { include: ["title", "date", "source", "country", "url", "theme"] } }),
  });
  if (!r.ok) throw new Error(`ReliefWeb ${r.status}`);
  const dados = await r.json() as { data?: Array<any> };
  const agora = new Date().toISOString();
  return (dados.data ?? []).flatMap((item): EventoMundo[] => {
    const f = item.fields ?? {};
    const titulo = String(f.title ?? "").trim(); if (!titulo) return [];
    const pais = f.country?.[0]?.name ?? null;
    const lugar = localizar(`${titulo} ${pais ?? ""}`);
    return [{
      id: `reliefweb:${item.id}`, categoria: classificar(titulo, "humanitario"), titulo,
      mensagem: "Relatório humanitário publicado na ReliefWeb (ONU/OCHA). Abra a fonte para o conteúdo completo.",
      nivel: nivelNoticia(titulo, "humanitario"),
      fonte: `${f.source?.[0]?.name ?? "ReliefWeb"} · via ReliefWeb (ONU/OCHA)`, fonteUrl: f.url ?? "https://reliefweb.int/",
      local: pais ?? lugar?.local ?? "Mundo", lat: lugar?.lat ?? null, lng: lugar?.lng ?? null,
      precisaoLocal: lugar ? "aproximada-pais" : "sem-local",
      observadoEm: f.date?.created ?? agora, atualizadoEm: agora, confianca: 90,
    }];
  });
}

const FONTES: Array<{ id: string; nome: string; detalhe: string; buscar: () => Promise<EventoMundo[]> }> = [
  { id: "desastres-oficiais", nome: "GDACS · USGS · NOAA NHC", detalhe: "desastres ativos com coordenada exata", buscar: buscarDesastres },
  { id: "gdelt", nome: "GDELT Project", detalhe: "imprensa mundial a cada ciclo, sem chave", buscar: buscarGdelt },
  { id: "noticias", nome: "Google Notícias (fonte original)", detalhe: "guerras, fome, humanitário, vulnerabilidade, clima, política", buscar: buscarRss },
  { id: "banco-mundial", nome: "Banco Mundial", detalhe: "fome, pobreza, água e eletricidade por país (ano da observação)", buscar: buscarVulnerabilidades },
  { id: "enso", nome: "NOAA CPC · ENSO", detalhe: "El Niño/La Niña pelo ONI mensal oficial", buscar: buscarEnso },
  { id: "reliefweb", nome: "ReliefWeb · ONU/OCHA", detalhe: "relatórios humanitários — exige appname aprovado", buscar: buscarReliefWeb },
];

export async function atualizarMundo(forcar = false): Promise<MundoData> {
  if (!forcar && cache && cache.expira > Date.now()) return cache.data;
  if (emVoo) return emVoo;
  emVoo = (async () => {
    const resultados = await Promise.allSettled(FONTES.map((f) => f.buscar()));
    const agora = new Date();
    const fontes: FonteMundo[] = [];
    const todos: EventoMundo[] = [];
    resultados.forEach((resultado, i) => {
      const fonte = FONTES[i];
      if (resultado.status === "fulfilled") {
        ultimoSucesso[fonte.id] = agora.toISOString();
        fontes.push({ id: fonte.id, nome: fonte.nome, ok: true, itens: resultado.value.length, ultimoSucesso: agora.toISOString(), detalhe: fonte.detalhe });
        todos.push(...resultado.value);
      } else {
        // Fonte fora do ar: mantém itens anteriores dela (stale honesto) e diz o motivo.
        const anteriores = (cache?.data.eventos ?? []).filter((e) =>
          fonte.id === "desastres-oficiais" ? e.id.startsWith("hazard:") :
          fonte.id === "gdelt" ? e.id.startsWith("gdelt:") :
          fonte.id === "noticias" ? e.id.startsWith("rss:") :
          fonte.id === "banco-mundial" ? e.id.startsWith("wb:") :
          fonte.id === "enso" ? e.id.startsWith("enso:") : e.id.startsWith("reliefweb:"));
        todos.push(...anteriores);
        fontes.push({ id: fonte.id, nome: fonte.nome, ok: false, itens: anteriores.length, ultimoSucesso: ultimoSucesso[fonte.id] ?? null, detalhe: `${fonte.detalhe} · agora: ${(resultado.reason as Error)?.message ?? "indisponível"}${anteriores.length ? " (mostrando último dado bom)" : ""}` });
      }
    });
    const vistos = new Set<string>();
    const eventos = todos
      .filter((e) => { const chave = e.categoria === "desastre" || e.id.startsWith("wb:") ? e.id : `${e.categoria}:${e.titulo.toLowerCase().slice(0, 80)}`; if (vistos.has(chave)) return false; vistos.add(chave); return true; })
      .sort((a, b) => PESO[b.nivel] - PESO[a.nivel] || new Date(b.observadoEm).getTime() - new Date(a.observadoEm).getTime())
      .slice(0, 320);
    ciclos += 1;
    const novos = eventos.filter((e) => !idsConhecidos.has(e.id)).length;
    idsConhecidos = new Set(eventos.map((e) => e.id));
    const contagens: Record<string, number> = { total: eventos.length, comLocal: eventos.filter((e) => e.lat != null).length };
    for (const e of eventos) contagens[e.categoria] = (contagens[e.categoria] ?? 0) + 1;
    const data: MundoData = {
      servico: "R.U.A. Mundo — agente + RAG + serviço de acontecimentos mundiais",
      atualizadoEm: agora.toISOString(),
      proximoCicloEm: new Date(agora.getTime() + CICLO_MS).toISOString(),
      cicloMinutos: CICLO_MS / 60000,
      agente: { nome: "Agente Mundo", ciclos, novosNoUltimoCiclo: ciclos === 1 ? 0 : novos, iniciadoEm },
      contagens, fontes, eventos,
      aviso: "Dados públicos reais com fonte e hora. Notícia não é alerta oficial nem dado sigiloso; coordenada de notícia/indicador é aproximada (país) e rotulada; sem local citado, sem ponto no globo. Emergência no Brasil: Defesa Civil 199 · SAMU 192 · Bombeiros 193 · Polícia 190.",
    };
    cache = { expira: Date.now() + CICLO_MS, data };
    return data;
  })();
  try { return await emVoo; } finally { emVoo = null; }
}

/** Agente: ciclo automático que empurra os dados novos (socket) sem ninguém pedir. */
export function iniciarAgenteMundo(emitir: (evento: string, dados: unknown) => void) {
  const ciclo = async () => {
    try {
      const data = await atualizarMundo(true);
      emitir("mundo_update", { atualizadoEm: data.atualizadoEm, contagens: data.contagens, novos: data.agente.novosNoUltimoCiclo });
      emitir("analise_sinais", { kind: "mundo", source: "Agente Mundo", updatedAt: data.atualizadoEm });
    } catch { /* próximo ciclo tenta de novo; cache antigo continua servindo */ }
  };
  void ciclo();
  const timer = setInterval(() => void ciclo(), CICLO_MS);
  timer.unref?.();
  return timer;
}

/** RAG do Mundo: busca nos acontecimentos atuais e devolve com citação (fonte+hora+link). */
export function buscarMundoRag(pergunta: string, limite = 8) {
  const eventos = cache?.data.eventos ?? [];
  const termos = pergunta.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\W+/).filter((t) => t.length > 2);
  const sinonimos: Record<string, string[]> = {
    guerra: ["guerra", "conflito", "bombardeio"], fome: ["fome", "subaliment", "alimentar"],
    desastre: ["desastre", "terremoto", "furac", "enchente", "incendio", "vulcao"],
    pobreza: ["pobreza", "vulnerabilidade"], clima: ["clima", "calor", "nino", "nina", "seca"],
  };
  const expandidos = termos.flatMap((t) => sinonimos[t] ?? [t]);
  return eventos
    .map((e) => {
      const alvo = `${e.categoria} ${e.titulo} ${e.mensagem} ${e.local ?? ""} ${e.fonte}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const score = expandidos.reduce((s, t) => s + (alvo.includes(t) ? 1 : 0), 0) + PESO[e.nivel] / 10;
      return { evento: e, score };
    })
    .filter((i) => expandidos.length === 0 || i.score > PESO[i.evento.nivel] / 10)
    .sort((a, b) => b.score - a.score)
    .slice(0, limite)
    .map(({ evento }) => ({
      categoria: evento.categoria, titulo: evento.titulo, nivel: evento.nivel, local: evento.local,
      fonte: evento.fonte, fonteUrl: evento.fonteUrl, observadoEm: evento.observadoEm,
      trecho: evento.mensagem.slice(0, 300),
    }));
}

/** Converte pro formato do feed (desastre já entra pelo canal oficial — sem duplicar). */
export function mundoFeedItems(data: MundoData) {
  return data.eventos.filter((e) => e.categoria !== "desastre").slice(0, 120).map((e) => ({
    id: `mundo-${e.id}`,
    itemType: "bot" as const,
    botId: "rua-agente-mundo",
    kind: "news" as const,
    sourceType: `mundo_${e.categoria}`,
    sourceName: e.fonte,
    sourceUrl: e.fonteUrl,
    title: e.titulo,
    message: e.mensagem,
    level: e.nivel,
    confidence: e.confianca,
    lat: e.lat, lng: e.lng,
    neighborhood: e.local ?? "Mundo",
    fingerprint: `mundo:${e.id}`,
    observedAt: e.observadoEm,
    createdAt: e.observadoEm,
    expiresAt: null,
  }));
}

export const MUNDO_SAAS = {
  servico: "R.U.A. Mundo (SaaS interno)",
  oQueE: "Serviço que coleta, normaliza e entrega acontecimentos mundiais (desastres, guerras, fome, vulnerabilidades, humanitário, clima, política) pro feed, globo, JARVIS e API — atualizado sozinho a cada 5 minutos.",
  endpoints: [
    "GET /api/mundo — tudo: eventos, contagens, fontes e estado do agente",
    "GET /api/mundo/eventos?categoria=guerra&nivel=high&limite=50",
    "GET /api/mundo/status — saúde das fontes e próximo ciclo",
    "POST /api/mundo/rag { pergunta } — busca com citação (login)",
    "Socket.IO: evento mundo_update a cada ciclo",
  ],
  versao: "2.0",
  planos: [
    { nome: "Comunidade", preco: "grátis", estado: "ativo", inclui: "app, feed Mundo ao vivo, globo, alertas com fonte" },
    { nome: "Prefeitura/organização", preco: "proposta (ainda não vendido)", estado: "proposta", inclui: "instalação, suporte, relatórios e API dedicada — só com contrato" },
  ],
  limites: "Fontes públicas com cache de 5 min; notícia não é alerta oficial; sem dado sigiloso.",
  honesto: "Hoje é serviço interno gratuito da R.U.A. com API de leitura. Cobrança, planos pagos e multi-tenant (várias organizações) ainda NÃO existem — entram só se o Jon decidir vender, com contrato e custo ditos antes.",
};
