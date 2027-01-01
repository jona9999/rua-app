/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Comunidades.tsx
 * O que é: Comunidades de verdade: criar, entrar, sair, postar; quem cria modera; membros reais do banco.
 * ⚠️ CUIDADO: nunca inventar membros/online.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { Globe2, MapPin, Plus, Users, ChevronLeft, Trash2, BadgeCheck, Bell, TriangleAlert, Cog, CloudSun } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import SaudeHospitais from "@/components/SaudeHospitais";

type Comunidade = {
  id: string; nome: string; descricao?: string; cidade?: string; dono?: string;
  oficial: boolean; membros: number; posts: number; online: number;
  capa?: string | null; tags?: string[]; souMembro: boolean; souDono: boolean;
  publicacoes?: any[];
};
const api = async (url: string, opts?: RequestInit) => {
  const r = await fetch(url, { headers: { "Content-Type": "application/json" }, ...opts });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Erro");
  return j;
};

/** Última palavra do nome em destaque (laranja/ciano), como na referência. */
function NomeDestaque({ nome, alerta }: { nome: string; alerta?: boolean }) {
  const partes = nome.trim().split(/\s+/);
  if (partes.length < 2) return <>{nome}</>;
  return <>{partes.slice(0, -1).join(" ")} <span className={alerta ? "com-destaque-laranja" : "com-destaque-ciano"}>{partes[partes.length - 1]}</span></>;
}

export default function Comunidades() {
  const params = useParams() as { id?: string };
  const [, navegar] = useLocation();
  const [lista, setLista] = useState<Comunidade[]>([]);
  const [atual, setAtual] = useState<Comunidade | null>(null);
  const [criando, setCriando] = useState(false);
  const [nome, setNome] = useState(""); const [descricao, setDescricao] = useState(""); const [cidade, setCidade] = useState("");
  const [texto, setTexto] = useState(""); const [erro, setErro] = useState(""); const [carregando, setCarregando] = useState(true);

  const carregar = async () => {
    setCarregando(true);
    try {
      if (params.id) setAtual(await api(`/api/comunidades/${params.id}`));
      else setLista(await api("/api/comunidades"));
    } catch (e: any) { setErro(e.message); }
    setCarregando(false);
  };
  useEffect(() => { carregar(); }, [params.id]);

  const criar = async () => {
    setErro("");
    try {
      const c = await api("/api/comunidades", { method: "POST", body: JSON.stringify({ nome, descricao, cidade }) });
      navegar(`/comunidades/${c.id}`);
    } catch (e: any) { setErro(e.message); }
  };
  const entrarSair = async (c: Comunidade) => {
    try {
      const r = await api(`/api/comunidades/${c.id}/${c.souMembro ? "sair" : "entrar"}`, { method: "POST" });
      if (params.id) setAtual({ ...atual!, ...r }); else setLista(lista.map((x) => x.id === c.id ? r : x));
    } catch (e: any) { setErro(e.message); }
  };
  const postar = async () => {
    if (!atual) return; setErro("");
    try {
      await api("/api/publicacoes", { method: "POST", body: JSON.stringify({ texto, categoria: "comunidade", comunidadeId: atual.id }) });
      setTexto(""); carregar();
    } catch (e: any) { setErro(e.message); }
  };
  const remover = async (pubId: string) => {
    if (!atual) return;
    await api(`/api/comunidades/${atual.id}/publicacoes/${pubId}`, { method: "DELETE" }).catch(() => {});
    carregar();
  };

  const selo = (c: Comunidade) => {
    if (/alerta/i.test(c.nome)) return <span className="com-selo alerta"><TriangleAlert aria-hidden /> ALERTA</span>;
    if (/rob[oó]tica/i.test(c.nome)) return <span className="com-selo"><Cog aria-hidden /></span>;
    if (/clima/i.test(c.nome)) return <span className="com-selo alerta"><CloudSun aria-hidden /></span>;
    return null;
  };

  const card = (c: Comunidade) => (
    <article key={c.id} className="com-card2" data-testid={`comunidade-${c.id}`}>
      <button className="com-foto" onClick={() => navegar(`/comunidades/${c.id}`)} aria-label={`Abrir ${c.nome}`}>
        {c.capa
          ? <img src={c.capa} alt="" loading="lazy" />
          : <span className="com-foto-vazia"><Globe2 aria-hidden /></span>}
        {selo(c)}
      </button>
      <div className="com-corpo">
        <h2><NomeDestaque nome={c.nome} alerta={/alerta/i.test(c.nome)} />
          {c.oficial && <BadgeCheck className="com-oficial" aria-label="Oficial" />}</h2>
        <p className="com-local">
          {c.cidade ? <><MapPin aria-hidden /> {c.cidade}{c.cidade === "Souto Soares" ? " • BA" : c.cidade === "Bahia" ? " • Brasil" : ""}</>
            : <><Globe2 aria-hidden /> Brasil • Educação</>}
        </p>
        <p className="com-membros"><Users aria-hidden /> <b>{c.membros.toLocaleString("pt-BR")}</b> {c.membros === 1 ? "membro" : "membros"}
          {c.online > 0 && <span className="com-online"><i /> {c.online} online</span>}</p>
        {!!c.tags?.length && (
          <p className="com-tags">{c.tags.map((t) => <span key={t}>{t}</span>)}</p>
        )}
        <div className="com-acoes2">
          {c.souDono
            ? <button className="com-entrar2" onClick={() => navegar(`/comunidades/${c.id}`)}>Abrir</button>
            : <button className={c.souMembro ? "com-sair2" : "com-entrar2"} onClick={() => entrarSair(c)}>
                {c.souMembro ? "Sair" : "Entrar"}</button>}
        </div>
      </div>
    </article>
  );

  return (
    <main className="com-wrap2">
      <header className="com-topo">
        <button className="hex-btn" onClick={() => navegar(params.id ? "/comunidades" : "/")} aria-label="Voltar">
          <ChevronLeft aria-hidden />
        </button>
        <h1 className="com-titulo">{params.id && atual ? atual.nome : "Comunidades"}</h1>
        <button className="hex-btn" onClick={() => navegar("/feed")} aria-label="Notificações e feed">
          <Bell aria-hidden /><i className="hex-ponto" />
        </button>
      </header>
      {!params.id && <p className="com-sub">Conecte-se. Participe. Fortaleça sua cidade.</p>}
      {erro && <p className="com-erro" role="alert">{erro}</p>}
      {carregando && <p className="com-vazio">Carregando…</p>}

      {!params.id && !carregando && (
        <>
          <button className="com-criar2" onClick={() => setCriando(!criando)} data-testid="criar-comunidade">
            <Plus aria-hidden /> Criar comunidade
          </button>
          {criando && (
            <section className="com-form">
              <input placeholder="Nome da comunidade" value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} />
              <textarea placeholder="Descrição (sobre o que é?)" value={descricao} maxLength={300} onChange={(e) => setDescricao(e.target.value)} />
              <input placeholder="Cidade (opcional)" value={cidade} maxLength={80} onChange={(e) => setCidade(e.target.value)} />
              <button className="com-criar2" onClick={criar}>Criar agora</button>
            </section>
          )}
          {lista.length === 0 && <p className="com-vazio">Nenhuma comunidade ainda. Cria a primeira!</p>}
          {lista.map(card)}
          <SaudeHospitais />
        </>
      )}

      {params.id && atual && !carregando && (
        <>
          {card(atual)}
          {atual.descricao && <p className="com-desc">{atual.descricao}</p>}
          {atual.souMembro ? (
            <section className="com-form">
              <textarea placeholder={`Postar em ${atual.nome}…`} value={texto} maxLength={2000}
                onChange={(e) => setTexto(e.target.value)} data-testid="post-comunidade" />
              <button className="com-criar2" onClick={postar} disabled={texto.trim().length < 2}>Publicar</button>
            </section>
          ) : <p className="com-vazio">Entre na comunidade para postar nela.</p>}
          {(atual.publicacoes ?? []).length === 0 && <p className="com-vazio">Nenhum post ainda aqui.</p>}
          {(atual.publicacoes ?? []).map((p: any) => (
            <article key={p.id} className="com-post">
              <b>@{p.handle || p.autor}</b>
              <p>{p.texto}</p>
              {p.midiaUrl && p.midiaTipo === "imagem" && <img src={p.midiaUrl} alt={p.altText || ""} />}
              {atual.souDono && <button className="com-remover" onClick={() => remover(p.id)} aria-label="Remover post"><Trash2 /></button>}
            </article>
          ))}
        </>
      )}
      <div className="com-mapa-fundo" aria-hidden />
      <BottomNav />
    </main>
  );
}
