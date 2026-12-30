import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { Globe2, MapPin, Plus, Users, ArrowLeft, Trash2, BadgeCheck } from "lucide-react";
import BottomNav from "@/components/BottomNav";

type Comunidade = {
  id: string; nome: string; descricao?: string; cidade?: string; dono?: string;
  oficial: boolean; membros: number; posts: number; souMembro: boolean; souDono: boolean;
  publicacoes?: any[];
};
const api = async (url: string, opts?: RequestInit) => {
  const r = await fetch(url, { headers: { "Content-Type": "application/json" }, ...opts });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Erro");
  return j;
};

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

  const card = (c: Comunidade) => (
    <article key={c.id} className="com-card" data-testid={`comunidade-${c.id}`}>
      <div className="com-icone"><Globe2 aria-hidden /></div>
      <div className="com-info">
        <h2>{c.nome} {c.oficial && <BadgeCheck className="com-oficial" aria-label="Oficial" />}</h2>
        {c.descricao && <p>{c.descricao}</p>}
        <small><Users aria-hidden /> {c.membros} {c.membros === 1 ? "membro" : "membros"} · {c.posts} posts
          {c.cidade && <> · <MapPin aria-hidden /> {c.cidade}</>}</small>
      </div>
      <div className="com-acoes">
        <button className="com-abrir" onClick={() => navegar(`/comunidades/${c.id}`)}>Abrir</button>
        {!c.souDono && (
          <button className={c.souMembro ? "com-sair" : "com-entrar"} onClick={() => entrarSair(c)}>
            {c.souMembro ? "Sair" : "Entrar"}
          </button>
        )}
      </div>
    </article>
  );

  return (
    <main className="com-wrap">
      <header className="com-head">
        {params.id && <button className="com-voltar" onClick={() => navegar("/comunidades")} aria-label="Voltar"><ArrowLeft /></button>}
        <h1>{params.id && atual ? atual.nome : "Comunidades"}</h1>
      </header>
      {erro && <p className="com-erro" role="alert">{erro}</p>}
      {carregando && <p className="com-vazio">Carregando…</p>}

      {!params.id && !carregando && (
        <>
          <button className="com-criar" onClick={() => setCriando(!criando)} data-testid="criar-comunidade">
            <Plus aria-hidden /> Criar comunidade
          </button>
          {criando && (
            <section className="com-form">
              <input placeholder="Nome da comunidade" value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} />
              <textarea placeholder="Descrição (sobre o que é?)" value={descricao} maxLength={300} onChange={(e) => setDescricao(e.target.value)} />
              <input placeholder="Cidade (opcional)" value={cidade} maxLength={80} onChange={(e) => setCidade(e.target.value)} />
              <button className="com-criar" onClick={criar}>Criar agora</button>
            </section>
          )}
          {lista.length === 0 && <p className="com-vazio">Nenhuma comunidade ainda. Cria a primeira!</p>}
          {lista.map(card)}
        </>
      )}

      {params.id && atual && !carregando && (
        <>
          {card(atual)}
          {atual.souMembro ? (
            <section className="com-form">
              <textarea placeholder={`Postar em ${atual.nome}…`} value={texto} maxLength={2000}
                onChange={(e) => setTexto(e.target.value)} data-testid="post-comunidade" />
              <button className="com-criar" onClick={postar} disabled={texto.trim().length < 2}>Publicar</button>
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
      <BottomNav />
    </main>
  );
}
