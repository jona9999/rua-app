/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/RedeSocial.tsx
 * O que é: busca pessoas/comunidades/hashtags, seguir, bloquear,
 * notificações, stories/status 24h, salvos e compartilhar.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";
import { Bell, Bookmark, Ban, Search, Share2, UserPlus, UserMinus } from "lucide-react";

const api = async (url: string, opts?: RequestInit) => {
  const r = await fetch(url, { headers: { "Content-Type": "application/json" }, ...opts });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Erro");
  return j;
};

export default function RedeSocial({ isAdmin = false }: { isAdmin?: boolean }) {
  const [q, setQ] = useState("");
  const [resultado, setResultado] = useState<any>(null);
  const [notifs, setNotifs] = useState<any>({ naoLidas: 0, itens: [] });
  const [stories, setStories] = useState<any[]>([]);
  const [status, setStatus] = useState("");
  const [salvos, setSalvos] = useState<any[]>([]);
  const [pubs, setPubs] = useState<any[]>([]);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");

  const carregar = async () => {
    try {
      setNotifs(await api("/api/notificacoes"));
      setStories(await api("/api/stories"));
      setSalvos(await api("/api/salvos"));
      if (isAdmin) setPubs(await api("/api/publicacoes"));
    } catch {}
  };
  useEffect(() => { carregar(); }, [isAdmin]);

  const buscar = async () => {
    setErro("");
    try { setResultado(await api(`/api/busca?q=${encodeURIComponent(q)}`)); }
    catch (e: any) { setErro(e.message); }
  };
  const acaoPessoa = async (handle: string, rota: string) => {
    try { await api(`/api/${rota}/${handle}`, { method: "POST" }); buscar(); }
    catch (e: any) { setErro(e.message); }
  };
  const compartilhar = async (texto: string) => {
    const dados = { title: "R.U.A. — Rede Urbana de Ação", text: texto, url: "https://rua-x9z2.onrender.com" };
    try {
      if (navigator.share) await navigator.share(dados);
      else { await navigator.clipboard.writeText(`${texto} ${dados.url}`); setMsg("Link copiado pra compartilhar."); }
    } catch {}
  };

  return (
    <section className="rede" aria-labelledby="rede-titulo">
      <style>{css}</style>
      <h2 id="rede-titulo">Rede social da R.U.A.</h2>
      {erro && <p className="rede-erro" role="alert">{erro}</p>}
      {msg && <p className="rede-ok" role="status">{msg}</p>}

      <div className="rede-busca">
        <input placeholder="Buscar pessoa, comunidade ou #hashtag" value={q} maxLength={60}
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buscar()} aria-label="Buscar" />
        <button onClick={buscar}><Search aria-hidden /> Buscar</button>
      </div>
      {resultado && (
        <div className="rede-resultado">
          {(resultado.pessoas ?? []).map((p: any) => (
            <div key={p.username} className="rede-pessoa">
              <span><b>@{p.handle || p.username}</b><small>{p.seguidores} seguidores{p.cidade ? ` · ${p.cidade}` : ""}</small></span>
              <span className="rede-acoes">
                <button onClick={() => acaoPessoa(p.handle || p.username, "seguir")}>
                  {p.seguindo ? <><UserMinus aria-hidden /> Deixar de seguir</> : <><UserPlus aria-hidden /> Seguir</>}
                </button>
                <button onClick={() => acaoPessoa(p.handle || p.username, "bloquear")}>
                  <Ban aria-hidden /> {p.bloqueado ? "Desbloquear" : "Bloquear"}
                </button>
              </span>
            </div>
          ))}
          {(resultado.comunidades ?? []).map((c: any) => (
            <p key={c.id}><a href={`/comunidades/${c.id}`}>{c.nome}</a>{c.cidade ? ` · ${c.cidade}` : ""}</p>
          ))}
          {(resultado.publicacoes ?? []).map((p: any) => (
            <div key={p.id} className="rede-pub">
              <p><b>@{p.handle || p.autor}</b> {p.texto}</p>
              <span className="rede-acoes">
                <button onClick={async () => { await api(`/api/salvos/${p.id}`, { method: "POST" }); carregar(); }}>
                  <Bookmark aria-hidden /> Salvar / tirar
                </button>
                <button onClick={() => compartilhar(p.texto)}><Share2 aria-hidden /> Compartilhar</button>
              </span>
            </div>
          ))}
          {!resultado.pessoas?.length && !resultado.comunidades?.length && !resultado.publicacoes?.length &&
            <p>Nada encontrado pra “{q}”.</p>}
        </div>
      )}

      <h3><Bell aria-hidden /> Notificações {notifs.naoLidas > 0 && `(${notifs.naoLidas} novas)`}</h3>
      {notifs.itens.length === 0 && <p>Nenhuma notificação ainda. Seguidor novo e menção @você aparecem aqui.</p>}
      {notifs.itens.map((n: any) => (
        <p key={n.id} className={n.lida ? "rede-notif lida" : "rede-notif"}>{n.texto} <small>{new Date(n.createdAt).toLocaleString("pt-BR")}</small></p>
      ))}
      {notifs.naoLidas > 0 && <button className="rede-btn" onClick={async () => { await api("/api/notificacoes/ler", { method: "PATCH" }); carregar(); }}>Marcar todas como lidas</button>}

      <h3>Status da comunidade (some em 24h)</h3>
      <div className="rede-busca">
        <input placeholder="Seu status de hoje…" value={status} maxLength={280} onChange={(e) => setStatus(e.target.value)} aria-label="Status" />
        <button disabled={status.trim().length < 2} onClick={async () => {
          try { await api("/api/stories", { method: "POST", body: JSON.stringify({ texto: status }) }); setStatus(""); carregar(); }
          catch (e: any) { setErro(e.message); }
        }}>Postar status</button>
      </div>
      {stories.length === 0 && <p>Nenhum status nas últimas 24h.</p>}
      {stories.map((s: any) => <p key={s.id} className="rede-notif"><b>@{s.handle || s.autor}</b> {s.texto}</p>)}

      <h3><Bookmark aria-hidden /> Salvos</h3>
      {salvos.length === 0 && <p>Nada salvo ainda — busca uma publicação e toca em Salvar.</p>}
      {salvos.map((p: any) => (
        <div key={p.id} className="rede-pub">
          <p><b>@{p.handle || p.autor}</b> {p.texto}</p>
          <span className="rede-acoes">
            <button onClick={async () => { await api(`/api/salvos/${p.id}`, { method: "POST" }); carregar(); }}>Tirar dos salvos</button>
            <button onClick={() => compartilhar(p.texto)}><Share2 aria-hidden /> Compartilhar</button>
          </span>
        </div>
      ))}

      {isAdmin && (
        <>
          <h3>Admin: validar denúncia (+10 pontos)</h3>
          {pubs.filter((p: any) => p.categoria === "infraestrutura").length === 0 && <p>Nenhuma denúncia de infraestrutura recente.</p>}
          {pubs.filter((p: any) => p.categoria === "infraestrutura").slice(0, 20).map((p: any) => (
            <div key={p.id} className="rede-pub">
              <p><b>@{p.handle || p.autor}</b> {p.texto}</p>
              <span className="rede-acoes">
                <button onClick={async () => {
                  try { await api(`/api/publicacoes/${p.id}/validar`, { method: "POST", body: JSON.stringify({ real: true }) }); setMsg("Denúncia validada: +10 pontos pro autor."); }
                  catch (e: any) { setErro(e.message); }
                }}>Validar denúncia real (+10)</button>
              </span>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

const css = `
.rede{max-width:980px;margin:22px auto;padding:20px;border:1px solid rgba(34,211,238,.35);background:rgba(6,18,30,.94);color:#e6f4f2}
.rede h2{margin:0 0 14px;text-transform:uppercase;font-style:italic;color:#a5f3fc}
.rede h3{display:flex;gap:7px;align-items:center;margin:22px 0 10px;color:#67e8f9}
.rede h3 svg{width:18px;height:18px}
.rede-erro{color:#fda4af}.rede-ok{color:#6ee7b7}
.rede-busca{display:flex;gap:8px;flex-wrap:wrap}
.rede-busca input{flex:1;min-width:200px;padding:12px;border:1px solid rgba(34,211,238,.4);background:rgba(4,16,26,.9);color:#e6f4f2;font:inherit}
.rede-busca button,.rede-btn{display:inline-flex;gap:6px;align-items:center;padding:12px 14px;border:0;background:linear-gradient(90deg,#0891b2,#22d3ee);color:#04202b;font-weight:900;cursor:pointer}
.rede-busca svg{width:16px;height:16px}
.rede-pessoa,.rede-pub{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px;margin-top:10px;border:1px solid rgba(34,211,238,.25);background:rgba(10,32,50,.7)}
.rede-pessoa small{display:block;color:#9fc6c0}
.rede-acoes{display:inline-flex;gap:8px;flex-wrap:wrap}
.rede-acoes button{display:inline-flex;gap:6px;align-items:center;padding:9px 11px;border:1px solid rgba(103,232,249,.45);background:transparent;color:#a5f3fc;font-weight:700;cursor:pointer}
.rede-acoes svg{width:15px;height:15px}
.rede-notif{padding:10px 12px;border-left:3px solid #fb923c;background:rgba(251,146,60,.08)}
.rede-notif.lida{border-color:rgba(103,232,249,.35);opacity:.7}
.rede a{color:#67e8f9;font-weight:800}
`;
