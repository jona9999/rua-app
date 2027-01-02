/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/BatePapo.tsx
 * O que é: Bate-papo: conversas e grupos, só membros leem/enviam.
 * ⚠️ CUIDADO: permissão de membro é conferida no servidor.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import BottomNav from "@/components/BottomNav";

interface Conversa { id: string; tipo: string; nome: string; membros: string[]; ultima: string | null; naoLidas?: number; online?: string[] }
interface Mensagem { id: string; autor: string; texto: string; created_at: string }

export default function BatePapo() {
  const qc = useQueryClient();
  const [ativa, setAtiva] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [nomeGrupo, setNomeGrupo] = useState("");
  const [membros, setMembros] = useState("");
  const [usuarioDm, setUsuarioDm] = useState("");
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [meuNome, setMeuNome] = useState("");
  useState(() => { fetch("/api/me", { credentials: "include" }).then((r) => r.json()).then((u) => setMeuNome(u.username ?? "")).catch(() => {}); });
  const { data: conversas, isError } = useQuery<Conversa[]>({ queryKey: ["/api/chat/conversas"], refetchInterval: 8000 });
  const { data: mensagens } = useQuery<Mensagem[]>({ queryKey: [`/api/chat/conversas/${ativa}/mensagens`], enabled: !!ativa, refetchInterval: 4000 });
  const post = async (url: string, body: unknown) => {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error ?? "Não deu certo");
    return d;
  };
  const criar = useMutation({ mutationFn: (b: unknown) => post("/api/chat/conversas", b), onSuccess: (d) => { setErro(""); setAtiva(d.id); qc.invalidateQueries({ queryKey: ["/api/chat/conversas"] }); }, onError: (e: Error) => setErro(e.message) });
  const enviar = useMutation({ mutationFn: () => post(`/api/chat/conversas/${ativa}/mensagens`, { texto }), onSuccess: () => { setTexto(""); qc.invalidateQueries({ queryKey: [`/api/chat/conversas/${ativa}/mensagens`] }); }, onError: (e: Error) => setErro(e.message) });
  return (
    <main className="bp-wrap">
      <h1>Bate-papo</h1>
      <p>Conversas e grupos além das comunidades. Precisa estar logado.</p>
      {isError && <p><a href="/cadastro">Entrar ou criar conta →</a></p>}
      {erro && <p role="alert">{erro}</p>}
      <section className="bp-criar">
        <h2>Novo grupo</h2>
        <input value={nomeGrupo} onChange={(e) => setNomeGrupo(e.target.value)} placeholder="Nome do grupo" />
        <input value={membros} onChange={(e) => setMembros(e.target.value)} placeholder="@usuarios separados por vírgula" />
        <button disabled={!nomeGrupo.trim()} onClick={() => criar.mutate({ tipo: "grupo", nome: nomeGrupo, membros: membros.split(",").map((s) => s.trim().replace(/^@/, "")).filter(Boolean) })}>Criar grupo</button>
        <h2>Nova conversa</h2>
        <input value={usuarioDm} onChange={(e) => setUsuarioDm(e.target.value)} placeholder="@usuario" />
        <button disabled={!usuarioDm.trim()} onClick={() => criar.mutate({ tipo: "dm", membros: [usuarioDm.trim().replace(/^@/, "")] })}>Conversar</button>
      </section>
      <section className="bp-lista">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar conversa ou pessoa…" aria-label="Buscar conversa" />
        {(conversas ?? []).filter((c) => !busca || (c.nome + c.membros.join(" ")).toLowerCase().includes(busca.toLowerCase())).map((c) => (
          <button key={c.id} className={ativa === c.id ? "ativa" : ""} onClick={() => setAtiva(c.id)}>
            <b>{c.online?.length ? "🟢 " : ""}{c.nome}{c.naoLidas ? ` (${c.naoLidas} não lida${c.naoLidas > 1 ? "s" : ""})` : ""}</b><small>{c.online?.length ? `online: ${c.online.join(", ")} · ` : ""}{c.membros.join(", ")}{c.ultima ? ` · ${c.ultima}` : ""}</small>
          </button>
        ))}
        {!conversas?.length && !isError && <p>Nenhuma conversa ainda — cria um grupo ou chama alguém pelo @.</p>}
      </section>
      {ativa && (
        <section className="bp-mensagens">
          {(mensagens ?? []).map((m) => <p key={m.id}><b>@{m.autor}:</b> {m.texto} <small>{new Date(m.created_at.replace(" ", "T") + "Z").toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</small>{m.autor === meuNome && <button aria-label="Apagar minha mensagem" onClick={async () => { await fetch(`/api/chat/conversas/${ativa}/mensagens/${m.id}`, { method: "DELETE", credentials: "include" }); qc.invalidateQueries({ queryKey: [`/api/chat/conversas/${ativa}/mensagens`] }); }}>apagar</button>}</p>)}
          <button onClick={async () => { await fetch(`/api/chat/conversas/${ativa}/sair`, { method: "POST", credentials: "include" }); setAtiva(null); qc.invalidateQueries({ queryKey: ["/api/chat/conversas"] }); }}>Sair desta conversa</button>
          {!mensagens?.length && <p>Sem mensagens ainda. Manda a primeira.</p>}
          <div className="bp-enviar">
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Mensagem…" onKeyDown={(e) => e.key === "Enter" && texto.trim() && enviar.mutate()} />
            <button disabled={!texto.trim()} onClick={() => enviar.mutate()}>Enviar</button>
          </div>
        </section>
      )}
      <BottomNav />
    </main>
  );
}
