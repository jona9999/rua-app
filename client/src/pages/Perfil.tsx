/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Perfil.tsx
 * O que é: Perfil do usuário: foto, bio, cidade, pontos, publicações e moderação do admin.
 * ⚠️ CUIDADO: dados vêm da sessão, não do que o navegador manda.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Camera, Eye, LogOut, MapPin, Settings, ShieldAlert } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import Configuracoes from "@/components/Configuracoes";
import ApoiarCriador from "@/components/ApoiarCriador";
import RedeSocial from "@/components/RedeSocial";
import { arquivoParaBase64, useMe } from "@/lib/sessao";

type Pub = {
  id: string; texto: string; categoria: string; local: string | null;
  midiaUrl: string | null; midiaTipo: string | null; altText: string | null;
  sensivel: boolean; status: string; motivo: string | null; createdAt: string;
};

function Midia({ pub }: { pub: Pub }) {
  const [revelar, setRevelar] = useState(false);
  if (!pub.midiaUrl) return null;
  const borrado = pub.sensivel && !revelar;
  return (
    <div className="perfil-midia">
      {pub.midiaTipo === "video"
        ? <video src={pub.midiaUrl} controls={!borrado} style={borrado ? { filter: "blur(24px)" } : undefined} />
        : <img src={pub.midiaUrl} alt={pub.altText || "Imagem da publicação"} style={borrado ? { filter: "blur(24px)" } : undefined} />}
      {borrado && (
        <button className="perfil-revelar" onClick={() => setRevelar(true)}>
          <Eye aria-hidden /> Conteúdo sensível — tocar para ver
        </button>
      )}
    </div>
  );
}

export default function Perfil() {
  const { data: me, isLoading } = useMe();
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const [aba, setAba] = useState<"publicacoes" | "config">("publicacoes");
  const [editando, setEditando] = useState(false);
  const [bio, setBio] = useState("");
  const [cidade, setCidade] = useState("");
  const [bairro, setBairro] = useState("");
  const [msg, setMsg] = useState("");

  const { data: minhas } = useQuery<Pub[]>({
    queryKey: ["/api/minhas-publicacoes"], enabled: !!me,
    queryFn: async () => (await fetch("/api/minhas-publicacoes", { credentials: "include" })).json(),
  });
  const { data: diretrizes } = useQuery<{ diretrizes: string[] }>({ queryKey: ["/api/diretrizes"] });
  const { data: moderacao } = useQuery<{ fila: Pub[] }>({
    queryKey: ["/api/moderacao/fila"], enabled: !!me?.isAdmin,
    queryFn: async () => (await fetch("/api/moderacao/fila", { credentials: "include" })).json(),
  });

  if (isLoading) return <main className="perfil"><p>Carregando…</p><BottomNav /></main>;
  if (!me) {
    return (
      <main className="perfil">
        <h1>Seu perfil</h1>
        <p>Entre ou crie sua conta para publicar, acompanhar denúncias e personalizar alertas.</p>
        <Link className="perfil-cta" href="/cadastro">Entrar / criar conta</Link>
        <BottomNav />
      </main>
    );
  }

  async function salvarPerfil(avatar?: File, capa?: File) {
    const corpo: Record<string, unknown> = {
      bio: bio || me!.bio, cidade: cidade || me!.cidade, bairro: bairro || me!.bairro,
    };
    if (avatar) { corpo.avatarBase64 = await arquivoParaBase64(avatar); corpo.avatarMime = avatar.type; }
    if (capa) { corpo.capaBase64 = await arquivoParaBase64(capa); corpo.capaMime = capa.type; }
    const r = await fetch("/api/perfil", {
      method: "PATCH", credentials: "include",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo),
    });
    setMsg(r.ok ? "Perfil salvo!" : "Erro ao salvar perfil");
    qc.invalidateQueries({ queryKey: ["/api/me"] });
    setEditando(false);
  }

  async function sair() {
    await fetch("/api/logout", { method: "POST", credentials: "include" });
    qc.invalidateQueries({ queryKey: ["/api/me"] });
    navigate("/cadastro");
  }

  async function moderar(id: string, acao: string) {
    await fetch(`/api/moderacao/${id}/${acao}`, { method: "POST", credentials: "include" });
    qc.invalidateQueries({ queryKey: ["/api/moderacao/fila"] });
    qc.invalidateQueries({ queryKey: ["/api/feed"] });
  }

  const iniciais = me.username.trim().charAt(0).toUpperCase();
  return (
    <main className="perfil">
      <div className="perfil-capa" style={me.capaUrl ? { backgroundImage: `url(${me.capaUrl})` } : undefined}>
        <label className="perfil-capa-btn"><Camera aria-hidden /> Capa
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden
            onChange={(e) => e.target.files?.[0] && salvarPerfil(undefined, e.target.files[0])} />
        </label>
      </div>
      <div className="perfil-cabeca">
        {me.avatarUrl
          ? <img className="perfil-avatar" src={me.avatarUrl} alt={`Foto de ${me.username}`} />
          : <span className="perfil-avatar perfil-iniciais" aria-hidden>{iniciais}</span>}
        <div>
          <h1>{me.username} {me.isAdmin && <BadgeCheck aria-label="Moderação" />}</h1>
          <p className="perfil-handle">@{me.handle} · {me.papel}</p>
          {(me.cidade || me.bairro) && <p><MapPin aria-hidden /> {[me.bairro, me.cidade].filter(Boolean).join(" · ")}</p>}
          {me.bio && <p>{me.bio}</p>}
          <p className="perfil-stats"><b>{minhas?.length ?? 0}</b> publicações · <b>{me.strikes}</b> strikes</p>
          {me.restritoAte && new Date(me.restritoAte) > new Date() && (
            <p className="perfil-restrito"><ShieldAlert aria-hidden /> Postagem pausada até {new Date(me.restritoAte).toLocaleString("pt-BR")}</p>
          )}
        </div>
      </div>

      <div className="perfil-acoes">
        <button onClick={() => { setBio(me.bio ?? ""); setCidade(me.cidade ?? ""); setBairro(me.bairro ?? ""); setEditando((v) => !v); }}>Editar perfil</button>
        <label className="perfil-foto-btn"><Camera aria-hidden /> Foto
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden
            onChange={(e) => e.target.files?.[0] && salvarPerfil(e.target.files[0])} />
        </label>
        <button onClick={() => setAba(aba === "config" ? "publicacoes" : "config")}><Settings aria-hidden /> Configurações</button>
        <button onClick={sair}><LogOut aria-hidden /> Sair</button>
      </div>
      {msg && <p role="status">{msg}</p>}

      {editando && (
        <form className="perfil-form" onSubmit={(e) => { e.preventDefault(); salvarPerfil(); }}>
          <label>Bio<textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={280} rows={3} /></label>
          <label>Cidade<input value={cidade} onChange={(e) => setCidade(e.target.value)} /></label>
          <label>Bairro<input value={bairro} onChange={(e) => setBairro(e.target.value)} /></label>
          <button type="submit">Salvar</button>
        </form>
      )}

      {aba === "config" ? <Configuracoes /> : (
        <section aria-label="Minhas publicações">
          <h2>Publicações</h2>
          {(minhas ?? []).length === 0 && <p>Nada por aqui ainda. Toque no <b>+</b> para publicar texto, foto ou vídeo.</p>}
          {(minhas ?? []).map((pub) => (
            <article key={pub.id} className="perfil-pub">
              <p>{pub.texto}</p>
              <Midia pub={pub} />
              <small>
                {pub.categoria} · {new Date(pub.createdAt).toLocaleString("pt-BR")} ·{" "}
                <b>{pub.status === "aprovado" ? "Público" : pub.status === "restrito" ? "Público com aviso sensível" : pub.status === "em_revisao" ? "Em revisão" : "Removido"}</b>
                {pub.motivo ? ` · ${pub.motivo}` : ""}
              </small>
            </article>
          ))}
        </section>
      )}

      {me.isAdmin && (
        <section className="perfil-moderacao" aria-label="Fila de moderação">
          <h2>Moderação</h2>
          {(moderacao?.fila ?? []).length === 0 && <p>Fila vazia.</p>}
          {(moderacao?.fila ?? []).map((pub) => (
            <article key={pub.id} className="perfil-pub">
              <p>{pub.texto}</p>
              <Midia pub={pub} />
              <small>{pub.status}{pub.motivo ? ` · ${pub.motivo}` : ""}</small>
              <div className="perfil-acoes">
                <button onClick={() => moderar(pub.id, "aprovar")}>Aprovar</button>
                <button onClick={() => moderar(pub.id, "restringir")}>Restringir (borrar)</button>
                <button onClick={() => moderar(pub.id, "remover")}>Remover + strike</button>
              </div>
            </article>
          ))}
        </section>
      )}

      <section id="diretrizes" className="perfil-diretrizes">
        <h2>Diretrizes da comunidade</h2>
        <ul>{(diretrizes?.diretrizes ?? []).map((d) => <li key={d}>{d}</li>)}</ul>
        <p>Moderação em camadas: checagem automática de texto, aviso de conteúdo sensível, denúncias da
          comunidade e revisão humana. Nenhum filtro é perfeito — conteúdo sinalizado fica fora do público
          até ser revisado. Discorda de uma decisão? Fale com a moderação pelo perfil oficial.</p>
      </section>
      <RedeSocial isAdmin={!!me.isAdmin} />
      <ApoiarCriador />
      <BottomNav />
    </main>
  );
}
