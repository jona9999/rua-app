/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Feed.tsx
 * O que é: Feed social: categorias, ordenação Em alta/Novo/Top, votos, desastres oficiais e emergências.
 * ⚠️ CUIDADO: desastre oficial nunca pode ser escondido por filtro de cidade.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bell, BellOff, Bookmark, BookmarkCheck, Brain, Building2, Check, CloudSun,
  Download, Eye, EyeOff, Landmark, MapPin, Pause, Play, Siren, Trash2,
  Users, Wrench, X, Globe2,
} from "lucide-react";
import BottomNav from "@/components/BottomNav";
import ClimaLocal from "@/components/ClimaLocalMuse";
import type { FeedItem } from "@/components/FeedItemCard";
import Configuracoes from "@/components/Configuracoes";
import { useMemoria, type CategoriaFeed, type EscopoLocal } from "@/lib/memoria";

interface PostDenuncia {
  id: string; author: string; type: string; title: string; description: string;
  lat: number | null; lng: number | null; category: string | null;
  gravity: string | null; neighborhood: string | null; createdAt: string;
}

interface ItemFeed {
  id: string;
  categoria: CategoriaFeed | "noticias";
  titulo: string;
  mensagem: string;
  fonte: string;
  fonteUrl: string | null;
  nivel: "critical" | "high" | "medium" | "low" | "normal";
  confianca: number | null;
  local: string | null;
  lat: number | null;
  lng: number | null;
  criadoEm: string;
  expiraEm: string | null;
  exemplo: boolean;
  midiaUrl?: string | null; midiaTipo?: string | null; altText?: string | null;
  sensivel?: boolean; publicacaoId?: string; handle?: string | null;
}

const CATEGORIAS: { id: CategoriaFeed | "tudo"; rotulo: string; icon: typeof Wrench; classe: string }[] = [
  { id: "tudo", rotulo: "Tudo", icon: Bell, classe: "cat-tudo" },
  { id: "infraestrutura", rotulo: "Infraestrutura", icon: Wrench, classe: "cat-infra" },
  { id: "desastres", rotulo: "Desastres naturais", icon: Siren, classe: "cat-desastre" },
  { id: "clima", rotulo: "Clima", icon: CloudSun, classe: "cat-clima" },
  { id: "politica", rotulo: "Política", icon: Landmark, classe: "cat-politica" },
  { id: "comunidade", rotulo: "Comunidade", icon: Users, classe: "cat-comunidade" },
  { id: "mundo", rotulo: "Mundo ao vivo", icon: Globe2, classe: "cat-mundo" },
];

const ROTULO_CATEGORIA: Record<ItemFeed["categoria"], string> = {
  infraestrutura: "Infraestrutura",
  desastres: "Desastre natural",
  clima: "Clima",
  politica: "Política",
  comunidade: "Comunidade",
  mundo: "Mundo ao vivo",
  noticias: "Notícia externa",
};

const NIVEL_ROTULO = { critical: "Crítico", high: "Atenção alta", medium: "Atenção", low: "Informativo", normal: "Monitorado" } as const;
const NIVEL_PESO = { critical: 5, high: 4, medium: 3, low: 2, normal: 1 } as const;

const PALAVRAS_POLITICA = /prefeitura|c[âa]mara|vereador|prefeito|governo|lei\b|decreto|di[áa]rio oficial|licita[çc][ãa]o|or[çc]amento|secretaria municipal/i;

// Cidade-base do projeto (nível cidade, sem localização precisa de ninguém).
const BASE = { lat: -12.09, lng: -41.64, nome: "Souto Soares · BA" };

function distanciaKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function classificar(item: FeedItem): ItemFeed {
  if ((item as any).itemType === "publicacao") {
    const p = item as any;
    return {
      id: `pub-${p.id}`, categoria: (p.categoria ?? "comunidade") as ItemFeed["categoria"],
      titulo: p.autor, mensagem: p.conteudo, fonte: `@${p.handle ?? p.autor}`, fonteUrl: null,
      nivel: "normal", confianca: null, local: p.local, lat: p.lat, lng: p.lng,
      criadoEm: p.createdAt, expiraEm: null, exemplo: false,
      midiaUrl: p.midiaUrl, midiaTipo: p.midiaTipo, altText: p.altText,
      sensivel: p.sensivel, publicacaoId: p.id, handle: p.handle,
    };
  }
  if (item.itemType === "social") {
    return {
      id: `social-${item.id}`, categoria: "comunidade",
      titulo: item.grupoNome ? `${item.grupoEmoji ?? ""} ${item.grupoNome}`.trim() : "Comunidade",
      mensagem: item.conteudo, fonte: `Comunidade · ${item.autor}`, fonteUrl: null,
      nivel: "normal", confianca: null, local: null, lat: null, lng: null,
      criadoEm: item.createdAt, expiraEm: null,
      exemplo: item.id.startsWith("sp-"),
    };
  }
  let categoria: ItemFeed["categoria"] = "noticias";
  if (item.kind === "weather") categoria = "clima";
  else if (item.kind === "official") categoria = "desastres";
  else if (item.kind === "local") categoria = "infraestrutura";
  else if (String((item as any).sourceType ?? "").startsWith("mundo_")) categoria = "mundo";
  else if (item.kind === "news" && PALAVRAS_POLITICA.test(`${item.title} ${item.message}`)) categoria = "politica";
  return {
    id: item.id, categoria, titulo: item.title, mensagem: item.message,
    fonte: item.sourceName, fonteUrl: item.sourceUrl, nivel: item.level,
    confianca: item.confidence, local: item.neighborhood, lat: item.lat, lng: item.lng,
    criadoEm: item.observedAt ?? item.createdAt, expiraEm: item.expiresAt,
    exemplo: false,
  };
}

function tempoAtras(iso: string) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 3600) return `há ${Math.max(1, Math.floor(s / 60))}min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)}h`;
  return `há ${Math.floor(s / 86400)}d`;
}

function MidiaFeed({ item }: { item: ItemFeed }) {
  const [revelar, setRevelar] = useState(false);
  const borrado = item.sensivel && !revelar;
  return (
    <div className="fd-midia">
      {item.midiaTipo === "video"
        ? <video src={item.midiaUrl!} controls={!borrado} style={borrado ? { filter: "blur(24px)" } : undefined} />
        : <img src={item.midiaUrl!} alt={item.altText || "Imagem da publicação"} loading="lazy" style={borrado ? { filter: "blur(24px)" } : undefined} />}
      {borrado && <button className="fd-revelar" onClick={() => setRevelar(true)}>Conteúdo sensível — tocar para ver</button>}
    </div>
  );
}


function EncaminharOrgao({ item }: { item: ItemFeed }) {
  const [orgaos, setOrgaos] = useState<any[] | null>(null);
  const [feito, setFeito] = useState<string[]>([]);
  const cidade = (item.local || "Souto Soares").split(/[-,]/)[0].trim() || "Souto Soares";
  const abrir = async () => {
    if (orgaos) return setOrgaos(null);
    const r = await fetch(`/api/orgaos?cidade=${encodeURIComponent(cidade)}`, { credentials: "include" });
    const j = await r.json().catch(() => ({ orgaos: [] }));
    setOrgaos(j.orgaos ?? []);
  };
  const enviar = async (o: any) => {
    const rotulo = o.orgao === "secretaria" ? "Secretaria de Infraestrutura" : "Câmara de Vereadores";
    const assunto = `Denúncia de infraestrutura — ${cidade} (protocolo R.U.A. ${item.publicacaoId})`;
    const corpo = `Olá, ${rotulo} de ${cidade}.\n\nProblema denunciado pela comunidade na R.U.A. — Rede Urbana de Ação:\n\n${item.titulo}\n${item.mensagem}\n\nLocal: ${item.local || cidade}${item.midiaUrl ? `\nFoto/vídeo: ${location.origin}${item.midiaUrl}` : ""}\nProtocolo R.U.A.: ${item.publicacaoId}\n\nSolicito providências e retorno. Obrigado.`;
    await fetch(`/api/publicacoes/${item.publicacaoId}/encaminhar`, { method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orgao: o.orgao, cidade }) }).catch(() => {});
    setFeito([...feito, o.orgao]);
    location.href = `mailto:${o.email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
  };
  return (
    <span className="fd-encaminhar">
      <button onClick={abrir} data-testid="encaminhar-orgao">🏛 Enviar ao órgão</button>
      {orgaos && (
        <span className="fd-encaminhar-box">
          {["secretaria", "camara"].map((tipo) => {
            const o = orgaos.find((x) => x.orgao === tipo);
            const rotulo = tipo === "secretaria" ? "Secretaria de Infraestrutura" : "Câmara de Vereadores";
            if (!o?.email) return <small key={tipo}>{rotulo} de {cidade}: email oficial não encontrado{o?.site ? <> — <a href={o.site} target="_blank" rel="noreferrer">site/ouvidoria</a></> : ""}</small>;
            return (
              <button key={tipo} onClick={() => enviar(o)}>
                {feito.includes(tipo) ? "✓ Encaminhada — " : "✉ "}Enviar para a {tipo === "secretaria" ? "Secretaria" : "Câmara"} ({o.email})
              </button>
            );
          })}
          <small>Abre seu app de email com tudo pronto — quem envia é você.</small>
        </span>
      )}
    </span>
  );
}

export default function Feed() {
  const { memoria, atualizar, alternarLista, registrarCategoriaVista, apagarMemoria, exportarMemoria } = useMemoria();
  const [ordenacao, setOrdenacao] = useState<"alta"|"novo"|"top">("alta");
  const [votos, setVotos] = useState<Record<string, number>>({});
  useEffect(() => { fetch("/api/votos", { credentials: "include" }).then((r) => r.ok ? r.json() : {}).then(setVotos).catch(() => {}); }, []);
  const votar = (id: string, valor: number) => { setVotos((v) => ({ ...v, [id]: (v[id] ?? 0) + valor })); fetch("/api/votos", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item: id, valor }) }).then((r) => r.json()).then((d) => { if (d.total !== undefined) setVotos((v) => ({ ...v, [id]: d.total })); }).catch(() => {}); };
  const [aba, setAba] = useState<CategoriaFeed | "tudo">("tudo");
  const [mostrarMemoria, setMostrarMemoria] = useState(false);
  const [novoRotulo, setNovoRotulo] = useState("");
  const [novoLugar, setNovoLugar] = useState("");

  const localSalvo = (() => { try { return JSON.parse(localStorage.getItem("rua-local-feed") ?? "null"); } catch { return null; } })();
  const feedUrl = localSalvo ? `/api/feed?lat=${localSalvo.lat}&lng=${localSalvo.lng}&name=${encodeURIComponent(localSalvo.nome ?? "Seu local")}` : "/api/feed";
  const { data: feed, isLoading, isError } = useQuery<{ items: FeedItem[] }>({ queryKey: [feedUrl], refetchInterval: 5 * 60 * 1000 });
  const { data: mundo } = useQuery<any>({ queryKey: ["/api/mundo/status"], refetchInterval: 5 * 60 * 1000, retry: 1 });
  const { data: posts } = useQuery<PostDenuncia[]>({ queryKey: ["/api/posts"] });
  const { data: hazards, isLoading: hazardsLoading, isError: hazardsError, refetch: refetchHazards } = useQuery<{ events: Array<any>; updatedAt?: string; sources?: string[] }>({ queryKey: ["/api/global-hazards"], refetchInterval: 5 * 60 * 1000, retry: 2 });

  const itens = useMemo<ItemFeed[]>(() => {
    const doFeed = (feed?.items ?? []).map(classificar);
    const denuncias: ItemFeed[] = (posts ?? []).map((p) => ({
      id: `post-${p.id}`, categoria: "infraestrutura" as const,
      titulo: p.title, mensagem: p.description,
      fonte: p.id.startsWith("ref-") ? "Dados de referência (exemplo)" : `Denúncia da comunidade · ${p.author}`,
      fonteUrl: null,
      nivel: p.gravity === "critica" ? "critical" : p.gravity === "alta" ? "high" : "normal",
      confianca: null, local: p.neighborhood, lat: p.lat, lng: p.lng,
      criadoEm: p.createdAt, expiraEm: null, exemplo: p.id.startsWith("ref-"),
    }));
    const desastresMundo: ItemFeed[] = (hazards?.events ?? []).map((ev) => ({
      id: `hazard-${ev.id}`, categoria: "desastres" as const,
      titulo: `${{ cyclone: "🌀 Ciclone", earthquake: "🌍 Terremoto", tsunami: "🌊 Tsunami/maremoto", flood: "🌧️ Enchente", wildfire: "🔥 Incêndio", drought: "☀️ Seca", volcano: "🌋 Vulcão" }[ev.kind as string] ?? "Desastre"} · ${ev.name}`,
      mensagem: `${ev.severityText ?? ev.description}${ev.country ? ` · ${ev.country}` : ""} · alerta ${ev.alertLevel}`,
      fonte: ev.source, fonteUrl: ev.sourceUrl,
      nivel: ev.alertLevel === "Red" ? "critical" : ev.alertLevel === "Orange" ? "high" : ev.alertLevel === "Yellow" ? "medium" : "low",
      confianca: null, local: ev.country, lat: ev.latitude, lng: ev.longitude,
      criadoEm: ev.observedAt, expiraEm: null, exemplo: false,
    }));
    const vistos = new Set<string>();
    return [...desastresMundo, ...doFeed, ...denuncias].filter((i) => {
      const chave = `${i.categoria}:${i.titulo.toLowerCase().slice(0, 80)}`;
      if (vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    });
  }, [feed, posts, hazards]);

  const agora = Date.now();
  const ativos = itens.filter((i) => !i.expiraEm || new Date(i.expiraEm).getTime() > agora);
  const expirados = itens.length - ativos.length;

  const contagens = useMemo(() => {
    const c: Record<string, number> = { tudo: ativos.length };
    for (const i of ativos) c[i.categoria] = (c[i.categoria] ?? 0) + 1;
    return c;
  }, [ativos]);

  const visiveis = useMemo(() => {
    const nivelMin = NIVEL_PESO[memoria.severidadeMinima];
    return ativos
      .filter((i) => aba === "tudo" || i.categoria === aba)
      .filter((i) => !memoria.dispensados.includes(i.id))
      .filter((i) => NIVEL_PESO[i.nivel] >= nivelMin || i.nivel === "critical")
      .filter((i) => {
        // Desastres oficiais são do mundo: alcance local não pode escondê-los
        if (i.categoria === "desastres" || i.categoria === "mundo") return true; // mundo não some por alcance local
        if (memoria.escopo === "mundo" || i.lat == null || i.lng == null) return true;
        const d = distanciaKm(BASE.lat, BASE.lng, i.lat, i.lng);
        const limite = { perto: memoria.raioKm, bairro: 5, cidade: 30, estado: 900, brasil: 4500, mundo: Infinity }[memoria.escopo];
        return d <= limite;
      })
      .sort((a, b) => {
        const segueA = a.categoria !== "noticias" && memoria.categoriasSeguidas.includes(a.categoria as CategoriaFeed) ? 1 : 0;
        const segueB = b.categoria !== "noticias" && memoria.categoriasSeguidas.includes(b.categoria as CategoriaFeed) ? 1 : 0;
        const distA = a.lat != null && a.lng != null ? distanciaKm(BASE.lat, BASE.lng, a.lat, a.lng) : 99999;
        const distB = b.lat != null && b.lng != null ? distanciaKm(BASE.lat, BASE.lng, b.lat, b.lng) : 99999;
        if (ordenacao === "novo") return new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
        if (ordenacao === "top") return (votos[b.id] ?? 0) - (votos[a.id] ?? 0) || NIVEL_PESO[b.nivel] - NIVEL_PESO[a.nivel];
        return (
          NIVEL_PESO[b.nivel] - NIVEL_PESO[a.nivel] ||
          segueB - segueA ||
          distA - distB ||
          new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime()
        );
      });
  }, [ativos, aba, memoria, ordenacao, votos]);

  function escolherAba(id: CategoriaFeed | "tudo") {
    setAba(id);
    if (id !== "tudo") registrarCategoriaVista(id);
  }

  return (
    <div className="fd">
      <style>{css}</style>
      <header className="fd-head">
        <div>
          <p className="fd-eyebrow"><span className="fd-led" aria-hidden /> R.U.A. · FEED ORGANIZADO</p>
          <h1>Cada alerta no seu lugar</h1>
        <div className="fd-ordenacao">{([["alta","Em alta"],["novo","Novo"],["top","Top"]] as const).map(([id,rotulo]) => <button key={id} className={ordenacao===id?"on":""} onClick={() => setOrdenacao(id)}>{rotulo}</button>)}</div>
          <p className="fd-sub">Infraestrutura, desastres, clima, política e comunidade separados — sem misturar.</p>
        </div>
        <button className="fd-memory-btn" onClick={() => setMostrarMemoria((v) => !v)} aria-expanded={mostrarMemoria}>
          <Brain aria-hidden /> Memória{memoria.pausada ? " (pausada)" : ""}
        </button>
      </header>

      {(aba==="clima"||aba==="tudo") && <ClimaLocal />}
      {(aba==="mundo"||aba==="tudo") && mundo && (
        <section className="fd-mundo" aria-label="Agente Mundo ao vivo">
          <b>🌍 Agente Mundo ao vivo</b>
          <span>{mundo.contagens?.total ?? 0} acontecimentos · {mundo.contagens?.desastre ?? 0} desastres · {mundo.contagens?.guerra ?? 0} guerras · {mundo.contagens?.fome ?? 0} fome · {mundo.contagens?.vulnerabilidade ?? 0} vulnerabilidades · {mundo.contagens?.humanitario ?? 0} humanitário</span>
          <small>Atualiza sozinho a cada {mundo.cicloMinutos} min de fontes públicas reais (GDACS/USGS/NOAA, GDELT, notícias com fonte original, Banco Mundial) e manda pro feed e pro globo. Último ciclo {new Date(mundo.atualizadoEm).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}{mundo.agente?.novosNoUltimoCiclo ? ` · ${mundo.agente.novosNoUltimoCiclo} novos` : ""}. Notícia não é alerta oficial.</small>
          <button onClick={() => escolherAba("mundo")}>Ver acontecimentos do mundo →</button>
        </section>
      )}
      <nav className="fd-tabs" aria-label="Categorias do feed">
        {CATEGORIAS.map(({ id, rotulo, icon: Icon, classe }) => (
          <button
            key={id}
            className={`fd-tab ${classe} ${aba === id ? "on" : ""}`}
            aria-pressed={aba === id}
            onClick={() => escolherAba(id)}
          >
            <Icon aria-hidden /> {rotulo}
            <span className="fd-count">{contagens[id] ?? 0}</span>
          </button>
        ))}
      </nav>

      <div className="fd-rail" aria-label="Destaques">
        <button onClick={() => escolherAba("desastres")}><span className="fd-rail-dot critico" />Críticos<b>{contagens.desastres ?? 0}</b></button>
        <button onClick={() => escolherAba("clima")}><span className="fd-rail-dot clima" />Clima<b>{contagens.clima ?? 0}</b></button>
        <button onClick={() => escolherAba("infraestrutura")}><span className="fd-rail-dot infra" />Cidade<b>{contagens.infraestrutura ?? 0}</b></button>
        <button onClick={() => escolherAba("comunidade")}><span className="fd-rail-dot social" />Comunidade<b>{contagens.comunidade ?? 0}</b></button>
        <a href="/comunidade">Social →</a>
        <div className="emergencia-rapida"><a href="tel:192"><b>192</b>SAMU</a><a href="tel:190"><b>190</b>Polícia</a><a href="tel:193"><b>193</b>Bombeiros</a><a href="tel:199"><b>199</b>Defesa Civil</a></div><div className="escala-calor" aria-hidden /><a href="/agro">🌱 Agro: plante na época certa →</a> <a href="/comunidades">Comunidades →</a> <a href="/grupos">Grupos →</a> <a href="/batepapo">Bate-papo →</a> <a href="/reportar-bug">Reportar bug →</a> <a href="/risco-guerras">Risco de guerras →</a> <a href="/configuracoes">Configurações →</a>
        <a href="/apresentacao">Apresentação →</a>
        <a href="/perfil">Meu perfil →</a>
      </div>

      <details className="fd-controls-wrap"><summary>Filtros · alcance, severidade e canal</summary>
      <section className="fd-controls" aria-label="Opções de localização e alertas">
        <label>
          Alcance
          <select
            value={memoria.escopo}
            onChange={(e) => atualizar({ escopo: e.target.value as EscopoLocal })}
          >
            <option value="perto">Perto de mim (raio)</option>
            <option value="bairro">Bairro (~5 km)</option>
            <option value="cidade">Cidade (~30 km)</option>
            <option value="estado">Estado</option>
            <option value="brasil">Brasil</option>
            <option value="mundo">Mundo</option>
          </select>
        </label>
        {memoria.escopo === "perto" && (
          <label>
            Raio: {memoria.raioKm} km
            <input type="range" min={1} max={200} value={memoria.raioKm}
              onChange={(e) => atualizar({ raioKm: Number(e.target.value) })} />
          </label>
        )}
        <label>
          Severidade mínima
          <select value={memoria.severidadeMinima}
            onChange={(e) => atualizar({ severidadeMinima: e.target.value as typeof memoria.severidadeMinima })}>
            <option value="normal">Todas</option>
            <option value="medium">Atenção ou mais</option>
            <option value="high">Atenção alta ou mais</option>
            <option value="critical">Só crítico</option>
          </select>
        </label>
        <label>
          Canal
          <select value={memoria.canal}
            onChange={(e) => atualizar({ canal: e.target.value as typeof memoria.canal })}>
            <option value="app">No app</option>
            <option value="site">No site</option>
            <option value="whatsapp-futuro">WhatsApp (futuro, com opt-in)</option>
          </select>
        </label>
        <p className="fd-base"><MapPin aria-hidden /> Clima do feed pelo seu local{localSalvo ? `: ${localSalvo.nome}` : ` (base ${BASE.nome})`} · <button onClick={() => navigator.geolocation?.getCurrentPosition(({ coords }) => { localStorage.setItem("rua-local-feed", JSON.stringify({ lat: coords.latitude, lng: coords.longitude, nome: "Seu local" })); window.location.reload(); })}>Usar minha localização</button></p>
      </section>
      </details>

      {aba !== "tudo" && (
        <div className="fd-followbar">
          <button
            className={memoria.categoriasSeguidas.includes(aba) ? "on" : ""}
            onClick={() => alternarLista("categoriasSeguidas", aba)}
          >
            <Bell aria-hidden /> {memoria.categoriasSeguidas.includes(aba) ? "Seguindo" : "Seguir"} {ROTULO_CATEGORIA[aba]}
          </button>
          <button
            className={memoria.categoriasSilenciadas.includes(aba) ? "on" : ""}
            onClick={() => alternarLista("categoriasSilenciadas", aba)}
          >
            <BellOff aria-hidden /> {memoria.categoriasSilenciadas.includes(aba) ? "Silenciada" : "Silenciar"}
          </button>
          <span>Alertas oficiais críticos nunca são escondidos pela memória.</span>
        </div>
      )}

      {mostrarMemoria && (
        <section className="fd-memory" aria-labelledby="fd-memoria-titulo">
          <h2 id="fd-memoria-titulo"><Brain aria-hidden /> Memória da R.U.A.</h2>
          <p>
            Fica <strong>só neste aparelho</strong> (localStorage): categorias seguidas/silenciadas, alcance e raio,
            lugares salvos por rótulo, alertas salvos/lidos/dispensados e preferências de notificação.
            <strong> Localização precisa não é guardada</strong> — lugares são texto em nível de bairro/cidade.
            Pra escola e menores: uso supervisionado, sem expor onde a criança está.
          </p>
          <Configuracoes />
          <div className="fd-memory-grid">
            <span>Seguindo: <b>{memoria.categoriasSeguidas.map((c) => ROTULO_CATEGORIA[c]).join(", ") || "nada"}</b></span>
            <span>Salvos: <b>{memoria.salvos.length}</b> · Lidos: <b>{memoria.lidos.length}</b> · Dispensados: <b>{memoria.dispensados.length}</b></span>
            <span>Recentes: <b>{memoria.categoriasRecentes.map((c) => ROTULO_CATEGORIA[c]).join(" → ") || "—"}</b></span>
            <span>Horário de silêncio: <b>{memoria.silencioInicio}–{memoria.silencioFim}</b></span>
          </div>
          <div className="fd-places">
            {memoria.lugaresSalvos.map((l, i) => (
              <span key={i} className="fd-place">
                <MapPin aria-hidden /> {l.rotulo}: {l.cidadeBairro}
                <button aria-label={`Remover ${l.rotulo}`}
                  onClick={() => atualizar({ lugaresSalvos: memoria.lugaresSalvos.filter((_, j) => j !== i) })}>
                  <X aria-hidden />
                </button>
              </span>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!novoRotulo.trim() || !novoLugar.trim()) return;
                atualizar({ lugaresSalvos: [...memoria.lugaresSalvos, { rotulo: novoRotulo.trim(), cidadeBairro: novoLugar.trim() }] });
                setNovoRotulo(""); setNovoLugar("");
              }}
            >
              <input placeholder="Rótulo (Casa, Escola…)" value={novoRotulo} onChange={(e) => setNovoRotulo(e.target.value)} />
              <input placeholder="Bairro/cidade" value={novoLugar} onChange={(e) => setNovoLugar(e.target.value)} />
              <button type="submit">Salvar lugar</button>
            </form>
          </div>
          <label className="fd-quiet">
            Silêncio das
            <input type="time" value={memoria.silencioInicio} onChange={(e) => atualizar({ silencioInicio: e.target.value })} />
            às
            <input type="time" value={memoria.silencioFim} onChange={(e) => atualizar({ silencioFim: e.target.value })} />
          </label>
          <div className="fd-memory-actions">
            <button onClick={() => atualizar({ pausada: !memoria.pausada })}>
              {memoria.pausada ? <Play aria-hidden /> : <Pause aria-hidden />}
              {memoria.pausada ? "Retomar memória" : "Pausar memória"}
            </button>
            <button onClick={exportarMemoria}><Download aria-hidden /> Exportar</button>
            <button className="danger" onClick={apagarMemoria}><Trash2 aria-hidden /> Apagar memória</button>
          </div>
        </section>
      )}

      <section className="fd-desastres-strip" aria-label="Desastres no mundo agora">
        <div><b>🌍 Desastres no mundo agora</b><span>{hazardsLoading ? "carregando fontes oficiais…" : hazardsError ? "fontes oficiais indisponíveis agora" : `${hazards?.events.length ?? 0} eventos ativos · ${(hazards?.sources ?? []).join(" · ")}${hazards?.updatedAt ? ` · atualizado ${tempoAtras(hazards.updatedAt)}` : ""}`}</span></div>
        {hazardsError ? <button onClick={() => refetchHazards()}>Tentar de novo</button> : <button onClick={() => escolherAba("desastres")}>Ver desastres →</button>}
      </section>
      <main className="fd-list" aria-live="polite">
        {isLoading && <div className="fd-skeleton" aria-label="Carregando feed"><span /><span /><span /></div>}
        {isError && <p className="fd-empty">Não consegui carregar o feed agora. Tenta de novo em instantes.</p>}
        {!isLoading && !isError && visiveis.length === 0 && (
          <div className="fd-empty">
            {aba === "politica" ? (
              <>
                <Landmark aria-hidden />
                <h2>Sem notificações de política por aqui — ainda</h2>
                <p>
                  Não inventamos item de política. A fonte planejada é oficial e apartidária: prefeitura, câmara,
                  Diário Oficial e gov.br, sempre com link e data, e só pra quem optar por seguir.
                  Notícias gerais que mencionam governo aparecem aqui rotuladas como notícia externa.
                </p>
              </>
            ) : (
              <p>Nada nesta categoria com os filtros atuais. Amplia o alcance ou baixa a severidade mínima.</p>
            )}
          </div>
        )}
        {visiveis.map((item) => {
          const dist = item.lat != null && item.lng != null ? distanciaKm(BASE.lat, BASE.lng, item.lat, item.lng) : null;
          const salvo = memoria.salvos.includes(item.id);
          const lido = memoria.lidos.includes(item.id);
          const segue = item.categoria !== "noticias" && memoria.categoriasSeguidas.includes(item.categoria as CategoriaFeed);
          return (
            <article key={item.id} className={`fd-card cat-${item.categoria} nivel-${item.nivel} ${lido ? "lido" : ""}`}>
              <div className="fd-voto"><button aria-label="Votar a favor" onClick={() => votar(item.id, 1)}>▲</button><b>{votos[item.id] ?? 0}</b><button aria-label="Votar contra" onClick={() => votar(item.id, -1)}>▼</button></div>
              <div className="fd-card-top">
                <span className="fd-avatar" aria-hidden>{(item.fonte || "R").trim().charAt(0).toUpperCase()}</span>
                <span className="fd-fonte-nome">{item.fonte}{/defesa civil|inmet|gdacs|noaa|cemaden/i.test(item.fonte) ? " ✓ oficial" : ""}</span>
                <span className="fd-badge">{ROTULO_CATEGORIA[item.categoria]}</span>
                <span className={`fd-sev sev-${item.nivel}`}>{NIVEL_ROTULO[item.nivel]}</span>
                {item.exemplo && <span className="fd-exemplo">EXEMPLO / REFERÊNCIA</span>}
                <time>{tempoAtras(item.criadoEm)}</time>
              </div>
              <h3>{item.titulo}</h3>
              <p>{item.mensagem}</p>
              {item.midiaUrl && <MidiaFeed item={item} />}
              <div className="fd-meta">
                <span>Fonte: {item.fonte}</span>
                {item.local && <span><MapPin aria-hidden /> {item.local}{dist != null ? ` · ~${dist < 1 ? "<1" : Math.round(dist)} km da base` : ""}</span>}
                {item.confianca != null && <span>Confiança da fonte: {item.confianca}%</span>}
                {item.expiraEm && <span>Vale até {new Date(item.expiraEm).toLocaleString("pt-BR")}</span>}
              </div>
              {segue && <p className="fd-why">Porque você segue {ROTULO_CATEGORIA[item.categoria]} em {BASE.nome}.</p>}
              <div className="fd-actions">
                <button onClick={() => alternarLista("salvos", item.id)} aria-pressed={salvo}>
                  {salvo ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />} {salvo ? "Salvo" : "Salvar"}
                </button>
                <button onClick={() => alternarLista("lidos", item.id)} aria-pressed={lido}>
                  {lido ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {lido ? "Lido" : "Marcar lido"}
                </button>
                <button onClick={() => alternarLista("dispensados", item.id)}>
                  <X aria-hidden /> Dispensar
                </button>
                {item.publicacaoId && (
                  <button onClick={async () => {
                    const r = await fetch(`/api/publicacoes/${item.publicacaoId}/denunciar`, {
                      method: "POST", credentials: "include",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ motivo: "conteúdo inapropriado" }),
                    });
                    alert(r.ok ? "Denúncia enviada. Obrigado por cuidar da comunidade." : "Entre para denunciar.");
                  }}>Denunciar</button>
                )}
                {item.publicacaoId && item.categoria === "infraestrutura" && <EncaminharOrgao item={item} />}
                {item.fonteUrl && (
                  <a href={item.fonteUrl} target="_blank" rel="noreferrer">Ver fonte</a>
                )}
              </div>
            </article>
          );
        })}
        {expirados > 0 && <p className="fd-expired">{expirados} alerta(s) expirado(s) oculto(s) automaticamente.</p>}
        <p className="fd-foot">
          <Building2 aria-hidden /> Emergência de verdade: Defesa Civil 199 · Bombeiros 193 · SAMU 192.
          A R.U.A. organiza e traduz — quem alerta oficialmente é o órgão competente.
        </p>
      </main>

      <a className="den-link-feed" href="/denuncias">🏛 Denunciar por assunto → órgão certo</a>
      <BottomNav />
    </div>
  );
}

const css = `
.fd{min-height:100vh;color:#e6f4f2;font-family:'Inter',system-ui,sans-serif;padding:22px 16px 120px;background:
 radial-gradient(900px 480px at 15% -10%,rgba(45,212,191,.20),transparent 60%),
 radial-gradient(800px 420px at 95% 10%,rgba(167,139,250,.16),transparent 60%),
 radial-gradient(700px 500px at 50% 110%,rgba(34,211,238,.12),transparent 60%),#050f17}
.fd *{box-sizing:border-box}
.fd-head{max-width:880px;margin:0 auto;display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap}
.fd-eyebrow{display:flex;align-items:center;gap:8px;letter-spacing:.2em;font-size:11px;font-weight:900;color:#2dd4bf;margin:0 0 8px}
.fd-led{width:9px;height:9px;border-radius:50%;background:#34d399;box-shadow:0 0 12px #34d399,0 0 26px rgba(52,211,153,.7);animation:fd-pulse 1.8s ease-in-out infinite}
@keyframes fd-pulse{50%{opacity:.45;transform:scale(.82)}}
.fd h1{margin:0;font-size:clamp(28px,6vw,42px);color:#f0fdfa;text-shadow:0 0 26px rgba(45,212,191,.35)}
.fd-sub{color:#a9c9c6;margin:8px 0 0;line-height:1.6}
.fd-memory-btn{display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:10px 16px;border-radius:999px;cursor:pointer;
 color:#ecfeff;font-weight:800;background:rgba(20,60,70,.45);border:1px solid rgba(94,234,212,.55);
 backdrop-filter:blur(12px);box-shadow:0 0 20px rgba(45,212,191,.28),inset 0 1px 0 rgba(255,255,255,.16)}
.fd-memory-btn svg{width:18px;height:18px;color:#2dd4bf}
.fd-desastres-strip{max-width:880px;margin:6px auto 14px;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 16px;border:1px solid rgba(251,113,133,.55);background:linear-gradient(160deg,rgba(60,12,20,.85),rgba(5,18,32,.92));clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,14px 100%,0 calc(100% - 14px))}.fd-desastres-strip b{display:block;font-size:17px}.fd-desastres-strip span{color:#fda4af;font-size:13px}.fd-desastres-strip button{min-height:44px;padding:10px 16px;font-weight:900;cursor:pointer;color:#fff;background:linear-gradient(90deg,#e11d48,#f97316);border:1px solid rgba(253,164,175,.7);clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px))}
.fd-tabs{max-width:880px;margin:22px auto 14px;display:flex;gap:9px;overflow-x:auto;padding:4px 2px 10px;scrollbar-width:none}
.fd-tabs::-webkit-scrollbar{display:none}
.fd-tab{flex:none;display:inline-flex;align-items:center;gap:7px;min-height:46px;padding:10px 15px;border-radius:999px;cursor:pointer;
 font-weight:800;font-size:13.5px;color:#c7e6e2;background:rgba(13,42,52,.45);border:1px solid rgba(148,210,205,.28);
 backdrop-filter:blur(12px);transition:transform .15s,box-shadow .15s}
.fd-tab svg{width:17px;height:17px}
.fd-tab:hover{transform:translateY(-1px)}
.fd-tab:focus-visible,.fd-card button:focus-visible,.fd-memory button:focus-visible{outline:2px solid #2dd4bf;outline-offset:2px}
.fd-count{font-size:11px;background:rgba(255,255,255,.12);border-radius:999px;padding:1px 8px}
.fd-tab.on{color:#04141a}
.fd-tab.cat-tudo.on{background:linear-gradient(90deg,#2dd4bf,#22d3ee);box-shadow:0 0 24px rgba(45,212,191,.55)}
.fd-tab.cat-infra.on{background:linear-gradient(90deg,#fbbf24,#f59e0b);box-shadow:0 0 24px rgba(251,191,36,.55)}
.fd-tab.cat-desastre.on{background:linear-gradient(90deg,#fb7185,#f97316);box-shadow:0 0 24px rgba(249,115,22,.55)}
.fd-tab.cat-clima.on{background:linear-gradient(90deg,#38bdf8,#2563eb);color:#eff6ff;box-shadow:0 0 24px rgba(56,189,248,.55)}
.fd-tab.cat-mundo.on{background:linear-gradient(90deg,#f59e0b,#dc2626);color:#fff7ed;box-shadow:0 0 24px rgba(245,158,11,.55)}
.fd-mundo{display:grid;gap:6px;margin:10px 0;padding:14px;border:1px solid rgba(245,158,11,.55);border-radius:14px;background:linear-gradient(135deg,rgba(69,26,3,.92),rgba(2,20,36,.95));color:#e0f2fe}.fd-mundo b{color:#fbbf24;font-size:18px}.fd-mundo span{font-weight:700}.fd-mundo small{color:#bae6fd;line-height:1.45}.fd-mundo button{justify-self:start;min-height:44px;padding:0 16px;border:1px solid #f59e0b;border-radius:10px;background:rgba(245,158,11,.16);color:#fde68a;font-weight:800}
.fd-card.cat-mundo{--cat:#f59e0b}
.fd-tab.cat-politica.on{background:linear-gradient(90deg,#a78bfa,#7c3aed);color:#f5f3ff;box-shadow:0 0 24px rgba(167,139,250,.55)}
.fd-tab.cat-comunidade.on{background:linear-gradient(90deg,#2dd4bf,#0d9488);box-shadow:0 0 24px rgba(20,184,166,.55)}
.fd-controls{max-width:880px;margin:0 auto;display:flex;flex-wrap:wrap;gap:12px;align-items:end;
 border:1px solid rgba(94,234,212,.25);border-radius:20px;padding:16px;background:rgba(10,34,46,.45);backdrop-filter:blur(14px);
 box-shadow:inset 0 1px 0 rgba(255,255,255,.10),0 14px 40px rgba(0,0,0,.35)}
.fd-controls label{display:grid;gap:6px;font-size:12px;font-weight:800;letter-spacing:.04em;color:#9fc6c2}
.fd-controls select,.fd-controls input[type=range]{min-height:42px}
.fd-controls select{border-radius:12px;border:1px solid rgba(94,234,212,.4);background:rgba(4,18,26,.85);color:#ecfeff;padding:8px 10px;font-size:14px}
.fd-controls input[type=range]{accent-color:#2dd4bf}
.fd-base{display:flex;align-items:center;gap:6px;color:#8fb8b5;font-size:12.5px;margin:0}
.fd-base svg{width:15px;height:15px;color:#2dd4bf}
.fd-followbar{max-width:880px;margin:14px auto 0;display:flex;flex-wrap:wrap;gap:10px;align-items:center;color:#93b8b4;font-size:12.5px}
.fd-followbar button{display:inline-flex;align-items:center;gap:7px;min-height:42px;padding:9px 15px;border-radius:999px;cursor:pointer;
 font-weight:800;color:#dff9f7;background:rgba(13,42,52,.5);border:1px solid rgba(148,210,205,.35);backdrop-filter:blur(10px)}
.fd-followbar button.on{border-color:#2dd4bf;box-shadow:0 0 18px rgba(45,212,191,.4)}
.fd-followbar svg{width:16px;height:16px}
.fd-memory{max-width:880px;margin:16px auto 0;border:1px solid rgba(167,139,250,.45);border-radius:22px;padding:20px;
 background:linear-gradient(160deg,rgba(46,32,84,.5),rgba(8,32,42,.65));backdrop-filter:blur(14px);box-shadow:0 0 34px rgba(167,139,250,.22)}
.fd-memory h2{display:flex;gap:10px;align-items:center;margin:0 0 10px;color:#ede9fe}
.fd-memory h2 svg{color:#a78bfa}
.fd-memory p{color:#c9c2e8;line-height:1.65;font-size:14px}
.fd-memory-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:9px;color:#b9d8d5;font-size:13.5px;margin:12px 0}
.fd-places{display:flex;flex-wrap:wrap;gap:9px;align-items:center;margin:12px 0}
.fd-place{display:inline-flex;gap:7px;align-items:center;border:1px solid rgba(94,234,212,.4);border-radius:999px;padding:7px 12px;font-size:13px;background:rgba(8,32,42,.6)}
.fd-place svg{width:14px;height:14px;color:#2dd4bf}
.fd-place button{background:none;border:none;color:#fda4af;cursor:pointer;display:grid;place-items:center}
.fd-places form{display:flex;gap:8px;flex-wrap:wrap}
.fd-places input,.fd-quiet input{border-radius:11px;border:1px solid rgba(148,210,205,.4);background:rgba(4,18,26,.85);color:#ecfeff;padding:9px 11px;min-height:42px}
.fd-places form button,.fd-memory-actions button{display:inline-flex;align-items:center;gap:7px;min-height:42px;padding:9px 15px;border-radius:999px;cursor:pointer;
 font-weight:800;color:#ecfeff;background:rgba(20,60,70,.55);border:1px solid rgba(94,234,212,.5)}
.fd-memory-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
.fd-memory-actions button.danger{border-color:rgba(251,113,133,.6);color:#fecdd3}
.fd-quiet{display:flex;gap:9px;align-items:center;color:#c9c2e8;font-size:13.5px;flex-wrap:wrap}
.fd-list{max-width:880px;margin:18px auto 0;display:grid;gap:13px}
.fd-card{position:relative;border-radius:20px;padding:18px;background:linear-gradient(160deg,rgba(16,48,60,.55),rgba(6,24,34,.72));
 border:1px solid rgba(148,210,205,.24);backdrop-filter:blur(14px);box-shadow:inset 0 1px 0 rgba(255,255,255,.09),0 16px 42px rgba(0,0,0,.38);overflow:hidden}
.fd-card::before{content:"";position:absolute;inset:0 auto 0 0;width:4px;background:var(--cat,#2dd4bf);box-shadow:0 0 18px var(--cat,#2dd4bf)}
.fd-card.cat-infraestrutura{--cat:#fbbf24}.fd-card.cat-desastres{--cat:#fb7185}.fd-card.cat-clima{--cat:#38bdf8}
.fd-card.cat-politica{--cat:#a78bfa}.fd-card.cat-comunidade{--cat:#2dd4bf}.fd-card.cat-noticias{--cat:#94a3b8}
.fd-card.nivel-critical{border-color:rgba(251,113,133,.65);box-shadow:0 0 30px rgba(244,63,94,.28),inset 0 1px 0 rgba(255,255,255,.1)}
.fd-card.lido{opacity:.72}
.fd-card-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.fd-badge{font-size:10.5px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#04141a;background:var(--cat,#2dd4bf);
 border-radius:999px;padding:3px 10px;box-shadow:0 0 14px var(--cat,#2dd4bf)}
.fd-sev{font-size:11px;font-weight:800;border-radius:999px;padding:3px 10px;border:1px solid}
.sev-critical{color:#fecdd3;border-color:rgba(251,113,133,.7);background:rgba(244,63,94,.16)}
.sev-high{color:#fed7aa;border-color:rgba(251,146,60,.7);background:rgba(249,115,22,.14)}
.sev-medium{color:#fde68a;border-color:rgba(251,191,36,.6);background:rgba(245,158,11,.12)}
.sev-low,.sev-normal{color:#bae6fd;border-color:rgba(56,189,248,.55);background:rgba(14,165,233,.12)}
.fd-exemplo{font-size:9.5px;font-weight:900;letter-spacing:.12em;color:#fbbf24;border:1px solid rgba(251,191,36,.6);border-radius:999px;padding:3px 9px}
.fd-card-top time{margin-left:auto;color:#7fa8a5;font-size:12px}
.fd-card h3{margin:12px 0 7px;font-size:16.5px;line-height:1.4;color:#f0fdfa}
.fd-card p{margin:0;color:#b9d8d5;line-height:1.65;font-size:14px}
.fd-meta{display:flex;flex-wrap:wrap;gap:7px 16px;margin-top:12px;color:#8fb8b5;font-size:12.5px}
.fd-meta span{display:inline-flex;gap:5px;align-items:center}
.fd-meta svg{width:14px;height:14px;color:#2dd4bf}
.fd-why{margin-top:10px!important;color:#5eead4!important;font-size:12.5px!important}
.fd-actions{display:flex;flex-wrap:wrap;gap:9px;margin-top:14px}
.fd-actions button,.fd-actions a{display:inline-flex;align-items:center;gap:7px;min-height:42px;padding:9px 14px;border-radius:999px;cursor:pointer;
 font-weight:800;font-size:13px;color:#dff9f7;text-decoration:none;background:rgba(13,42,52,.55);border:1px solid rgba(148,210,205,.35)}
.fd-actions svg{width:15px;height:15px;color:#2dd4bf}
.fd-empty{border:1px dashed rgba(167,139,250,.5);border-radius:20px;padding:26px;text-align:center;color:#c9c2e8;background:rgba(30,22,60,.35);backdrop-filter:blur(10px)}
.fd-empty svg{width:32px;height:32px;color:#a78bfa}
.fd-empty h2{color:#ede9fe}
.fd-empty p{line-height:1.7;max-width:560px;margin:0 auto}
.fd-skeleton{display:grid;gap:12px}
.fd-skeleton span{height:118px;border-radius:20px;background:linear-gradient(100deg,rgba(20,60,70,.35) 40%,rgba(94,234,212,.22) 50%,rgba(20,60,70,.35) 60%);background-size:200% 100%;animation:fd-shimmer 1.4s infinite}
@keyframes fd-shimmer{to{background-position:-200% 0}}
.fd-expired,.fd-foot{color:#7fa8a5;font-size:12.5px;text-align:center;line-height:1.7}
.fd-foot{display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap}
.fd-foot svg{width:15px;height:15px;color:#2dd4bf}
@media (prefers-reduced-motion:reduce){.fd-led,.fd-skeleton span{animation:none}.fd-tab{transition:none}}
`;
