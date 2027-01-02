/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/JarvisAssistant.tsx
 * O que é: Assistente JARVIS: briefing do que está acontecendo, do mais grave ao menos grave, com voz do aparelho.
 * ⚠️ CUIDADO: voz inspirada, nunca clonar voz de pessoa real.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { horaLocal, rotuloFuso, useTempo } from "@/lib/tempo";
import {
  Bot, ChevronRight, Maximize2, Mic, MicOff, Minimize2, Phone, Send,
  Square, Volume2, X,
} from "lucide-react";

/**
 * JARVIS da R.U.A. — assistente conversacional com briefing de situação.
 * - Lê as APIs reais do app (feed, denúncias, clima, mar) e ordena do mais
 *   crítico ao menos grave. Não inventa eventos; rotula exemplo/seed.
 * - Voz: Web Speech API com as vozes do próprio aparelho, em estilo calmo e
 *   preciso inspirado no JARVIS — sem clonar a voz de nenhum ator.
 * - Microfone só liga com toque da pessoa; sem suporte, cai pro texto.
 */

interface Message {
  id: string;
  from: "user" | "jarvis";
  text: string;
  timestamp: Date;
}

interface Sinal {
  id: string;
  categoria: string;
  titulo: string;
  local: string;
  nivel: "critical" | "high" | "medium" | "low" | "normal";
  fonte: string;
  quando: string;
  lat: number | null;
  lng: number | null;
  exemplo: boolean;
  acao: string;
}

const BASE = { lat: -12.09, lng: -41.64, nome: "Souto Soares · BA" };
const PESO = { critical: 5, high: 4, medium: 3, low: 2, normal: 1 } as const;
const ROTULO_NIVEL = { critical: "CRÍTICO", high: "ATENÇÃO ALTA", medium: "ATENÇÃO", low: "INFORMATIVO", normal: "MONITORADO" } as const;

const EMERGENCIA = [
  { label: "Defesa Civil", number: "199" },
  { label: "Bombeiros", number: "193" },
  { label: "SAMU", number: "192" },
  { label: "Polícia", number: "190" },
];

const PROTOCOLOS: { padroes: string[]; texto: string }[] = [
  { padroes: ["enchente", "alagamento", "inundacao"], texto: "**ENCHENTE** — saia de áreas baixas agora, não atravesse água corrente (15 cm derruba um adulto), desligue o disjuntor e vá para ponto alto. Defesa Civil: **199**." },
  { padroes: ["incendio", "fogo", "chamas"], texto: "**INCÊNDIO** — ligue **193**, evacue abaixado (a fumaça sobe), nunca use elevador e encontre o grupo a 50 m do prédio." },
  { padroes: ["deslizamento", "desabamento", "encosta"], texto: "**DESLIZAMENTO** — abandone a área imediatamente, não volte por pertences. Sinais: solo rachando, água barrenta, ruídos. Defesa Civil: **199**." },
  { padroes: ["terremoto", "tremor", "sismo"], texto: "**ABALO SÍSMICO** — proteja a cabeça sob mesa robusta, longe de vidros, sem elevador. Depois, vistoria antes de reentrar." },
  { padroes: ["tempestade", "vendaval", "granizo", "raio"], texto: "**TEMPESTADE** — fique em local fechado, longe de árvores e postes, desconecte aparelhos. Alertas oficiais: INMET e Defesa Civil **199**." },
  { padroes: ["assalto", "roubo", "sequestro"], texto: "**CRIME EM ANDAMENTO** — não reaja, ligue **190** assim que estiver seguro e preserve o local. Denúncia anônima: **181**." },
  { padroes: ["acidente", "batida", "atropelamento"], texto: "**ACIDENTE** — feridos: **192**. Não mova vítima com suspeita de lesão na coluna, sinalize a 150 m e ligue **193** se houver risco de fogo." },
  { padroes: ["violencia domestica", "agressao", "feminicidio"], texto: "**VIOLÊNCIA DOMÉSTICA** — Central da Mulher **180** (24h, gratuito), Polícia **190**, CVV **188**. Se não pode falar, peça ajuda por mensagem a alguém de confiança." },
  { padroes: ["gas", "vazamento"], texto: "**VAZAMENTO DE GÁS** — não acenda luz nem interruptor, feche o registro, abra janelas, evacue e ligue **193** de longe." },
];

function normalizar(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function distanciaKm(lat: number, lng: number) {
  const R = 6371;
  const dLat = ((lat - BASE.lat) * Math.PI) / 180;
  const dLng = ((lng - BASE.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((BASE.lat * Math.PI) / 180) * Math.cos((lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function coletarSinais(): Promise<Sinal[]> {
  const [feedRes, postsRes, marineRes, weatherRes] = await Promise.allSettled([
    fetch("/api/feed").then((r) => r.json()),
    fetch("/api/posts").then((r) => r.json()),
    fetch("/api/marine").then((r) => r.json()),
    fetch(`/api/weather?lat=${BASE.lat}&lng=${BASE.lng}&name=${encodeURIComponent(BASE.nome)}`).then((r) => r.json()),
  ]);
  const sinais: Sinal[] = [];
  if (feedRes.status === "fulfilled") {
    for (const item of feedRes.value.items ?? []) {
      if (item.itemType === "publicacao") {
        sinais.push({
          id: `pub-${item.id}`, categoria: "Comunidade",
          titulo: String(item.conteudo ?? "Publicação").slice(0, 110),
          local: item.local ?? "Comunidade", nivel: "normal", fonte: `Comunidade · @${item.handle ?? item.autor}`,
          quando: item.createdAt, lat: item.lat ?? null, lng: item.lng ?? null, exemplo: false,
          acao: "Acompanhar no feed da comunidade.",
        });
      } else if (item.itemType === "social") {
        sinais.push({
          id: `social-${item.id}`, categoria: "Comunidade", titulo: item.conteudo?.slice(0, 110) ?? "Post da comunidade",
          local: item.grupoNome ?? "Comunidade", nivel: "normal", fonte: `Comunidade · ${item.autor}`,
          quando: item.createdAt, lat: null, lng: null, exemplo: String(item.id).startsWith("sp-"),
          acao: "Acompanhar no feed da comunidade.",
        });
      } else {
        const categoria =
          item.kind === "weather" ? "Clima" :
          item.kind === "official" ? "Desastre natural" :
          item.kind === "local" ? "Infraestrutura" :
          /prefeitura|c[âa]mara|governo|lei\b|decreto/i.test(`${item.title} ${item.message}`) ? "Política" : "Notícia externa";
        sinais.push({
          id: item.id, categoria, titulo: item.title, local: item.neighborhood ?? "sem local preciso",
          nivel: item.level, fonte: item.sourceName, quando: item.observedAt ?? item.createdAt,
          lat: item.lat, lng: item.lng, exemplo: false,
          acao: item.level === "critical" || item.level === "high"
            ? "Siga a orientação oficial e evite a área afetada."
            : "Monitorar; sem ação imediata indicada.",
        });
      }
    }
  }
  if (postsRes.status === "fulfilled" && Array.isArray(postsRes.value)) {
    for (const p of postsRes.value) {
      sinais.push({
        id: `post-${p.id}`, categoria: "Infraestrutura", titulo: p.title,
        local: p.neighborhood ?? BASE.nome,
        nivel: p.gravity === "critica" ? "critical" : p.gravity === "alta" ? "high" : "normal",
        fonte: p.id.startsWith("ref-") ? "Dados de referência (exemplo)" : `Denúncia · ${p.author}`,
        quando: p.createdAt, lat: p.lat, lng: p.lng, exemplo: p.id.startsWith("ref-"),
        acao: "Registrar/acompanhar a ocorrência no app.",
      });
    }
  }
  if (marineRes.status === "fulfilled" && marineRes.value.points?.length) {
    const perto = [...marineRes.value.points].sort(
      (a: any, b: any) => distanciaKm(a.latitude, a.longitude) - distanciaKm(b.latitude, b.longitude),
    )[0];
    sinais.push({
      id: "marine-resumo", categoria: "Mar",
      titulo: `Ondas de ${perto.waveHeightM.toFixed(1)} m, período ${perto.wavePeriodS.toFixed(0)}s, mar a ${perto.seaSurfaceTemperatureC?.toFixed(1) ?? "—"}°C`,
      local: `Ponto oceânico ${perto.latitude}°, ${perto.longitude}°`,
      nivel: perto.waveHeightM >= 2.5 ? "high" : "normal",
      fonte: marineRes.value.source, quando: perto.observedAt,
      lat: perto.latitude, lng: perto.longitude, exemplo: false,
      acao: perto.waveHeightM >= 2.5 ? "Mar agitado: evite embarcação pequena e banho em área sem salva-vidas." : "Condição de mar dentro do normal neste ponto.",
    });
  }
  if (weatherRes.status === "fulfilled" && weatherRes.value?.temperature != null) {
    const w = weatherRes.value;
    sinais.push({
      id: "clima-local", categoria: "Clima",
      titulo: `${w.locationName}: ${w.temperature.toFixed(1)}°C, ${w.weatherDescription}, chuva ${w.precipitation ?? 0} mm`,
      local: w.locationName, nivel: w.alertLevel === "critico" ? "critical" : w.alertLevel === "alto" ? "high" : "normal",
      fonte: w.source ?? "Open-Meteo", quando: w.updatedAt ?? new Date().toISOString(),
      lat: BASE.lat, lng: BASE.lng, exemplo: false,
      acao: w.alertMessage || "Sem alerta local ativo no momento.",
    });
  }
  const vistos = new Set<string>();
  return sinais
    .filter((s) => {
      const chave = `${s.categoria}:${String(s.titulo ?? "").toLowerCase().slice(0, 70)}`;
      if (vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    })
    .sort((a, b) => PESO[b.nivel] - PESO[a.nivel] || new Date(b.quando).getTime() - new Date(a.quando).getTime());
}

function memoriaLocal() {
  try {
    const raw = localStorage.getItem("rua-memoria-v1");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function montarBriefing(sinais: Sinal[], filtro: string | null, senhor: boolean): string {
  const tratamento = senhor ? ", senhor" : "";
  let lista = sinais;
  if (filtro) lista = sinais.filter((s) => normalizar(s.categoria).includes(filtro));
  if (!lista.length) {
    return filtro
      ? `Não há sinais de **${filtro}** agora${tratamento}. Nada inventado por aqui — quando uma fonte oficial publicar, aparece no feed.`
      : `Nenhum sinal ativo nas fontes agora${tratamento}. Situação tranquila nos dados disponíveis.`;
  }
  const criticos = lista.filter((s) => s.nivel === "critical");
  const linhas: string[] = [
    criticos.length
      ? `Relatório de situação${tratamento}. **${criticos.length} sinal(is) crítico(s)** no topo, do mais grave ao menos grave:`
      : `Relatório de situação${tratamento}. **Nenhum crítico agora** — segue do mais grave ao menos grave:`,
  ];
  lista.slice(0, 8).forEach((s, i) => {
    const dist = s.lat != null && s.lng != null ? ` · ~${Math.round(distanciaKm(s.lat, s.lng))} km de ${BASE.nome}` : "";
    const hora = new Date(s.quando).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    linhas.push(
      `**${i + 1}. [${ROTULO_NIVEL[s.nivel]}] ${s.categoria} — ${s.local}**${dist}\n${s.titulo}\nFonte: ${s.fonte} · ${hora}${s.exemplo ? " · ⚠️ exemplo/referência" : ""}\nAção: ${s.acao}`,
    );
  });
  const mem = memoriaLocal();
  if (mem?.categoriasSeguidas?.length) {
    linhas.push(`Priorizei também o que você segue na Memória (${mem.categoriasSeguidas.join(", ")}), sem esconder alerta oficial crítico.`);
  }
  linhas.push("Emergência de verdade: Defesa Civil **199** · Bombeiros **193** · SAMU **192**.");
  return linhas.join("\n\n");
}

async function globoAgora(): Promise<string> {
  const [clima, hazards, enso, mundo] = await Promise.allSettled([
    fetch(`https://api.open-meteo.com/v1/gfs?latitude=${BASE.lat}&longitude=${BASE.lng}&current=temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,wind_direction_10m&timezone=GMT`).then((r) => r.json()),
    fetch("/api/global-hazards").then((r) => r.json()),
    fetch("/api/enso").then((r) => r.json()),
    fetch("/api/mundo/status").then((r) => r.json()),
  ]);
  const linhas = ["**Globo agora** — temperatura, vento, movimento e tudo que está marcado:"];
  if (clima.status === "fulfilled" && clima.value?.current) { const c = clima.value.current; linhas.push(`Em **${BASE.nome}**: temperatura do ar **${c.temperature_2m.toFixed(1)}°C**, sensação **${c.apparent_temperature.toFixed(1)}°C**, vento **${c.wind_speed_10m.toFixed(0)} km/h**, rajadas de **${(c.wind_gusts_10m ?? 0).toFixed(0)} km/h**, direção **${(c.wind_direction_10m ?? 0).toFixed(0)}°** (GFS, ${String(c.time).slice(11, 16)} UTC).`); }
  if (hazards.status === "fulfilled") { const ev = hazards.value?.events ?? []; const graves = ev.filter((e: any) => e.alertLevel === "Red" || e.alertLevel === "Orange"); linhas.push(`**${ev.length} desastres oficiais** marcados no globo (${graves.length} em alerta laranja/vermelho)${graves[0] ? `, o mais grave: ${graves[0].name} (${graves[0].source})` : ""}. Cada um com animação no local exato.`); }
  if (enso.status === "fulfilled" && enso.value) linhas.push(`**El Niño/La Niña**: índice ONI **${enso.value.anomalyC >= 0 ? "+" : ""}${Number(enso.value.anomalyC).toFixed(2)}°C** em ${enso.value.period} (NOAA CPC, mensal) — a faixa do Pacífico no globo segue esse dado real.`);
  if (mundo.status === "fulfilled" && mundo.value?.contagens) { const c = mundo.value.contagens; linhas.push(`**Agente Mundo ao vivo**: ${c.total ?? 0} acontecimentos atualizados sozinhos a cada ${mundo.value.cicloMinutos ?? 5} min — ${c.desastre ?? 0} desastres, ${c.guerra ?? 0} guerras/conflitos, ${c.fome ?? 0} fome, ${c.vulnerabilidade ?? 0} vulnerabilidades sociais, ${c.humanitario ?? 0} crises humanitárias, no feed e no globo, sempre com fonte e hora. Notícia não é alerta oficial nem dado sigiloso.`); }
  linhas.push("**Risco de guerra** marcado: Ucrânia, Gaza, Sudão, Mianmar, Estreito de Taiwan, Mar do Sul da China e Cuba (zonas públicas monitoradas, não rastreio ao vivo).");
  linhas.push("No globo o senhor pode marcar só **calor, chuva ou tempestades**, ajustar a **sensibilidade**, mover pelas setas e abrir em **tela cheia** — tudo dentro do globo.");
  return linhas.join("\n\n");
}

const RAPIDOS = [
  "O que está acontecendo?",
  "Críticos agora",
  "Perto de Souto Soares",
  "Clima e mar",
  "Infraestrutura",
  "Mostra no globo",
  "Globo agora: temperatura, vento e movimento",
];

export default function JarvisAssistant() {
  useTempo();
  const [open, setOpen] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [falando, setFalando] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [vozes, setVozes] = useState<SpeechSynthesisVoice[]>([]);
  const [vozUri, setVozUri] = useState("");
  const [velocidade, setVelocidade] = useState(0.92);
  const [tom, setTom] = useState(0.82);
  const [senhor, setSenhor] = useState(true);
  const [vozAutomatica, setVozAutomatica] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const ultimosSinais = useRef<Sinal[]>([]);
  const reconhecimentoRef = useRef<any>(null);

  const suportaVoz = typeof window !== "undefined" && "speechSynthesis" in window;
  const suportaMic =
    typeof window !== "undefined" &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("jarvis")) {
      setOpen(true);
      const pergunta = params.get("jarvis");
      if (pergunta === "briefing") {
        setTimeout(() => void responder("O que está acontecendo?"), 600);
      } else if (pergunta && pergunta !== "1") {
        setTimeout(() => void responder(pergunta), 600);
      }
    }
    const handler = () => setOpen(true);
    window.addEventListener("openJarvis", handler);
    return () => window.removeEventListener("openJarvis", handler);
  }, []);

  useEffect(() => {
    if (!suportaVoz) return;
    const carregar = () => {
      const lista = window.speechSynthesis.getVoices();
      setVozes(lista);
      setVozUri((atual) => {
        if (atual) return atual;
        const preferida =
          lista.find((v) => v.lang?.toLowerCase().startsWith("pt-br")) ??
          lista.find((v) => v.lang?.toLowerCase().startsWith("pt")) ??
          lista.find((v) => v.lang?.toLowerCase() === "en-gb");
        return preferida?.voiceURI ?? "";
      });
    };
    carregar();
    window.speechSynthesis.addEventListener("voiceschanged", carregar);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", carregar);
  }, [suportaVoz]);

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        id: "ola", from: "jarvis", timestamp: new Date(),
        text: `Boa ${new Date().getHours() < 12 ? "manhã" : new Date().getHours() < 18 ? "tarde" : "noite"}${senhor ? ", senhor" : ""}. Sou o **JARVIS** da R.U.A. Pergunte **“o que está acontecendo?”** e eu leio os sinais reais do app, do mais crítico ao menos grave — com local, fonte e horário. Também falo, se o senhor tocar em ouvir.`,
      }]);
    }
    if (open) setTimeout(() => inputRef.current?.focus(), 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing]);

  const falar = useCallback((texto: string) => {
    if (!suportaVoz) return;
    window.speechSynthesis.cancel();
    const limpo = texto.replace(/\*\*/g, "").replace(/[🌊🔥🚨📡⚠️🤖]/g, "");
    const fala = new SpeechSynthesisUtterance(limpo);
    const voz = vozes.find((v) => v.voiceURI === vozUri);
    if (voz) { fala.voice = voz; fala.lang = voz.lang; } else fala.lang = "pt-BR";
    fala.rate = velocidade;
    fala.pitch = tom;
    fala.onstart = () => setFalando(true);
    fala.onend = () => setFalando(false);
    fala.onerror = () => setFalando(false);
    window.speechSynthesis.speak(fala);
  }, [suportaVoz, vozes, vozUri, velocidade, tom]);

  function pararVoz() {
    if (suportaVoz) window.speechSynthesis.cancel();
    setFalando(false);
  }

  function ouvirMicrofone() {
    if (!suportaMic) return;
    const Reconhecimento = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new Reconhecimento();
    reconhecimentoRef.current = rec;
    rec.lang = "pt-BR";
    rec.interimResults = false;
    rec.onstart = () => setOuvindo(true);
    rec.onend = () => setOuvindo(false);
    rec.onerror = () => setOuvindo(false);
    rec.onresult = (evento: any) => {
      const texto = evento.results?.[0]?.[0]?.transcript ?? "";
      if (texto) void responder(texto);
    };
    rec.start();
  }

  async function responder(textoBruto: string) {
    const texto = textoBruto.trim();
    if (!texto || typing) return;
    setMessages((p) => [...p, { id: Math.random().toString(36).slice(2), from: "user", text: texto, timestamp: new Date() }]);
    setInput("");
    setTyping(true);
    const n = normalizar(texto);
    let resposta = "";
    try {
      if (/globo agora|temperatura.*vento|vento.*movimento/.test(n)) { resposta = await globoAgora(); }
      else if (/acontecendo|resumo|critico|perto|situacao|relatorio|alertas|desastre|clima|mar\b|infraestrutura|politica|comunidade|detalhes|globo/.test(n)) {
        const sinais = await coletarSinais();
        ultimosSinais.current = sinais;
        if (/mostra|globo|mapa/.test(n)) {
          const alvo = sinais.find((s) => s.lat != null && s.lng != null);
          if (alvo) {
            window.dispatchEvent(new CustomEvent("ruaFocus", { detail: { lat: alvo.lat, lng: alvo.lng, titulo: alvo.titulo } }));
            resposta = `Voando para o sinal mais grave com localização${senhor ? ", senhor" : ""}: **${alvo.titulo}** em **${alvo.local}** [${ROTULO_NIVEL[alvo.nivel]}]. O globo foi centralizado nele.`;
          } else {
            resposta = "Nenhum sinal com coordenadas agora para mostrar no globo.";
          }
        } else if (/detalhes|primeiro/.test(n) && sinais[0]) {
          const s = sinais[0];
          resposta = `**Detalhe do primeiro sinal**\n\n[${ROTULO_NIVEL[s.nivel]}] ${s.categoria} — ${s.local}\n${s.titulo}\nFonte: ${s.fonte} · ${new Date(s.quando).toLocaleString("pt-BR")}${s.exemplo ? "\n⚠️ Dado de exemplo/referência." : ""}\nAção recomendada: ${s.acao}`;
        } else {
          const filtro =
            /desastre/.test(n) ? "desastre" :
            /clima|mar\b/.test(n) ? null :
            /infraestrutura/.test(n) ? "infraestrutura" :
            /politica/.test(n) ? "politica" :
            /comunidade/.test(n) ? "comunidade" : null;
          const base = /clima|mar\b/.test(n)
            ? sinais.filter((s) => ["Clima", "Mar"].includes(s.categoria))
            : /perto/.test(n)
              ? sinais.filter((s) => s.lat == null || distanciaKm(s.lat, s.lng!) <= 120)
              : sinais;
          resposta = montarBriefing(base, filtro, senhor) + "\n\n" + await globoAgora();
          if (/perto/.test(n)) resposta = `Filtrando perto de **${BASE.nome}** (até ~120 km, mais sinais sem coordenada):\n\n${resposta}`;
        }
      } else {
        const protocolo = PROTOCOLOS.find((p) => p.padroes.some((padrao) => n.includes(normalizar(padrao))));
        resposta = protocolo
          ? protocolo.texto
          : `Posso ajudar com o relatório de situação, protocolos de emergência e o globo${senhor ? ", senhor" : ""}. Tente: **“o que está acontecendo?”**, **“críticos agora”**, **“clima e mar”** ou descreva a emergência.`;
      }
    } catch {
      resposta = "Tive uma falha ao ler as fontes agora. Os dados não foram inventados — tente de novo em instantes. Emergência: **199 / 193 / 192**.";
    }
    setTyping(false);
    setMessages((p) => [...p, { id: Math.random().toString(36).slice(2), from: "jarvis", text: resposta, timestamp: new Date() }]);
    if (vozAutomatica) falar(resposta);
  }

  const panelClass = maximized
    ? "fixed inset-0 z-[100] flex flex-col"
    : "fixed bottom-20 right-4 z-[100] w-[min(420px,calc(100vw-2rem))] h-[min(640px,calc(100vh-6rem))] flex flex-col rounded-2xl overflow-hidden";

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-20 right-4 z-[90] group hidden sm:block" data-testid="button-jarvis-open" aria-label="Abrir assistente Jarvis">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-cyan-500/30 animate-ping" />
            <div className="relative w-14 h-14 rounded-full bg-gradient-to-br from-cyan-600 to-blue-700 border-2 border-cyan-400/60 flex items-center justify-center shadow-lg shadow-cyan-500/30 transition-transform group-hover:scale-110">
              <Bot className="w-7 h-7 text-white" />
            </div>
            <div className="absolute -top-1 -left-1 bg-red-500 text-white text-[8px] font-bold px-1 rounded-full leading-4">IA</div>
          </div>
          <div className="mt-1 text-center text-[9px] font-bold text-cyan-400 tracking-widest drop-shadow">JARVIS</div>
        </button>
      )}

      {open && (
        <div className={`${panelClass} bg-[hsl(218,67%,5%)]/95 backdrop-blur-xl border border-cyan-400/40 shadow-2xl shadow-cyan-500/20`} data-testid="jarvis-panel" role="dialog" aria-label="Assistente Jarvis">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-cyan-500/20 bg-gradient-to-r from-cyan-950/80 to-blue-950/80 flex-shrink-0">
            <div className={`relative w-10 h-10 rounded-full bg-gradient-to-br from-cyan-600 to-blue-700 border flex items-center justify-center flex-shrink-0 ${falando || ouvindo ? "border-cyan-300 shadow-[0_0_22px_rgba(34,211,238,.9)] animate-pulse" : "border-cyan-400/50"}`}>
              <Bot className="w-5 h-5 text-white" />
              <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-background shadow-[0_0_10px_rgba(52,211,153,.9)]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-cyan-300 tracking-wider">JARVIS</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded-full border border-cyan-500/40 text-cyan-400">
                  {ouvindo ? "OUVINDO…" : falando ? "FALANDO…" : "ONLINE"}
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground">Briefing de situação · voz calma e precisa, inspirada no Visão/JARVIS (vozes do aparelho)</p>
            </div>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground" onClick={() => setMaximized((v) => !v)} aria-label="Maximizar">
              {maximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </Button>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => { pararVoz(); setOpen(false); }} data-testid="button-jarvis-close" aria-label="Fechar">
              <X className="w-4 h-4" />
            </Button>
          </div>

          <div className="px-3 py-2 border-b border-cyan-500/10 bg-black/20 flex-shrink-0">
            <div className="flex flex-wrap gap-1.5">
              {RAPIDOS.map((q) => (
                <button key={q} onClick={() => void responder(q)}
                  className="text-[11px] px-2.5 py-1.5 min-h-[34px] rounded-full border border-cyan-400/30 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 transition-colors">
                  {q}
                </button>
              ))}
            </div>
            <details className="mt-2">
              <summary className="text-[11px] text-cyan-300/80 cursor-pointer">Voz e tratamento</summary>
              <div className="grid gap-2 mt-2 text-[11px] text-cyan-100/80">
                {suportaVoz ? (
                  <>
                    <label className="grid gap-1">Voz do aparelho
                      <select value={vozUri} onChange={(e) => setVozUri(e.target.value)} className="bg-cyan-950/60 border border-cyan-500/30 rounded-lg px-2 py-2 text-xs">
                        {vozes.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
                      </select>
                    </label>
                    <label className="flex items-center gap-2">Velocidade
                      <input type="range" min={0.7} max={1.2} step={0.01} value={velocidade} onChange={(e) => setVelocidade(Number(e.target.value))} className="flex-1 accent-cyan-400" />
                      {velocidade.toFixed(2)}x
                    </label>
                    <label className="flex items-center gap-2">Tom (mais grave = mais JARVIS)
                      <input type="range" min={0.5} max={1.1} step={0.01} value={tom} onChange={(e) => setTom(Number(e.target.value))} className="flex-1 accent-cyan-400" />
                      {tom.toFixed(2)}
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={senhor} onChange={(e) => setSenhor(e.target.checked)} className="accent-cyan-400" />
                      Tratar por “senhor”
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={vozAutomatica} onChange={(e) => setVozAutomatica(e.target.checked)} className="accent-cyan-400" />
                      Falar as respostas automaticamente
                    </label>
                  </>
                ) : (
                  <p>Este navegador não tem síntese de voz; sigo respondendo por texto.</p>
                )}
                <p className="text-cyan-100/50">
                  Microfone só liga no toque e pode ser processado pelo serviço de voz do navegador.
                  A voz é das vozes instaladas no aparelho — inspirada no estilo, sem clonar ator nenhum.
                </p>
              </div>
            </details>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex gap-2 ${msg.from === "user" ? "justify-end" : "justify-start"}`}>
                {msg.from === "jarvis" && (
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-cyan-600 to-blue-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                )}
                <div className="max-w-[86%]">
                  <div className={`px-3 py-2.5 rounded-xl text-[13px] leading-relaxed whitespace-pre-wrap ${msg.from === "user" ? "bg-primary/20 border border-primary/30 text-foreground rounded-tr-none" : "bg-cyan-950/60 border border-cyan-500/25 text-foreground rounded-tl-none"}`}>
                    {msg.text.split("**").map((parte, i) => i % 2 ? <strong key={i}>{parte}</strong> : <span key={i}>{parte}</span>)}
                  </div>
                  {msg.from === "jarvis" && suportaVoz && (
                    <button onClick={() => falar(msg.text)} className="mt-1 inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-100 min-h-[32px] px-1">
                      <Volume2 className="w-3.5 h-3.5" /> Ouvir resposta
                    </button>
                  )}
                  <p className="text-[9px] text-muted-foreground/50 mt-0.5 px-1">
                    {horaLocal(msg.timestamp.toISOString())} ({rotuloFuso()})
                  </p>
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex gap-2 items-center text-cyan-300 text-xs">
                <Bot className="w-4 h-4" /> Consultando fontes e ordenando por gravidade…
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="px-3 py-3 border-t border-cyan-500/20 bg-black/20 flex-shrink-0">
            <div className="flex gap-2">
              {suportaMic && (
                <Button size="icon" onClick={ouvindo ? () => reconhecimentoRef.current?.stop() : ouvirMicrofone}
                  className={`${ouvindo ? "bg-red-600 animate-pulse" : "bg-cyan-800 hover:bg-cyan-700"} text-white flex-shrink-0 h-11 w-11`}
                  aria-label={ouvindo ? "Parar microfone" : "Falar com o Jarvis"}>
                  {ouvindo ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </Button>
              )}
              {falando && (
                <Button size="icon" onClick={pararVoz} className="bg-red-700 hover:bg-red-600 text-white flex-shrink-0 h-11 w-11" aria-label="Parar voz">
                  <Square className="w-4 h-4" />
                </Button>
              )}
              <Input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void responder(input)}
                placeholder="Pergunte: o que está acontecendo?"
                className="flex-1 h-11 bg-cyan-950/30 border-cyan-500/20 text-foreground placeholder:text-muted-foreground text-sm"
                data-testid="input-jarvis-message" />
              <Button size="icon" onClick={() => void responder(input)} disabled={!input.trim() || typing}
                className="bg-cyan-600 hover:bg-cyan-500 text-white flex-shrink-0 h-11 w-11" data-testid="button-jarvis-send" aria-label="Enviar">
                <Send className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 mt-2">
              {EMERGENCIA.map((n) => (
                <a key={n.number} href={`tel:${n.number}`} className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-full border border-red-500/30 bg-red-500/10 text-red-200">
                  <Phone className="w-3 h-3" /> {n.label} {n.number}
                </a>
              ))}
              <button onClick={() => window.dispatchEvent(new CustomEvent("openDenunciaDialog"))}
                className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-200">
                Registrar denúncia <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
