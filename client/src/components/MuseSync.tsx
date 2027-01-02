/**
 * EXPLICAÇÃO DIDÁTICA — MuseSync.tsx
 * Sincronização R.U.A. → Muse da pessoa: ela escolhe canais (WhatsApp/
 * Instagram/Facebook) e assuntos, ACEITA, recebe a instrução+token pra colar
 * no Muse dela; a R.U.A. gera os alertas reais e põe na fila; o Muse dela
 * busca e entrega com o link. Sem aceite, nada entra na fila; entrega externa
 * sem o Muse dela/API oficial não é fingida — fica pendente visível aqui.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";

const CANAIS = [["whatsapp", "WhatsApp"], ["instagram", "Instagram"], ["facebook", "Facebook"]] as const;
const CATS = [["desastre", "Desastres"], ["clima", "Clima"], ["guerra", "Guerras"], ["fome", "Fome"], ["vulnerabilidade", "Vulnerabilidades"], ["humanitario", "Crises humanitárias"], ["politica", "Política mundial"]] as const;

export default function MuseSync() {
  const [conexao, setConexao] = useState<any>(null);
  const [fila, setFila] = useState<any[]>([]);
  const [canais, setCanais] = useState<string[]>(["whatsapp"]);
  const [cats, setCats] = useState<string[]>(["desastre", "clima"]);
  const [instrucao, setInstrucao] = useState("");
  const [msg, setMsg] = useState("");

  const carregar = () => fetch("/api/muse-sync", { credentials: "include" }).then((r) => r.json()).then((d) => {
    setConexao(d.conexao); setFila(d.fila ?? []);
    if (d.conexao) { setCanais(d.conexao.canais?.length ? d.conexao.canais : ["whatsapp"]); setCats(d.conexao.categorias?.length ? d.conexao.categorias : ["desastre", "clima"]); }
  }).catch(() => {});
  useEffect(() => { carregar(); }, []);

  const alternar = (lista: string[], set: (v: string[]) => void, v: string) => set(lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);
  const salvar = async () => { await fetch("/api/muse-sync", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ canais, categorias: cats, nivelMinimo: "high" }) }); };
  const aceitar = async () => {
    await salvar();
    const r = await fetch("/api/muse-sync/aceitar", { method: "POST", credentials: "include" });
    const d = await r.json();
    if (r.ok) { setConexao(d.conexao); setFila(d.fila ?? []); setInstrucao(d.instrucaoParaOMuse); setMsg(`Conexão ativa ✅ ${d.novosNaFila} alerta(s) reais já na fila pro teu Muse.`); }
    else setMsg("Erro ao ativar a conexão");
  };
  const sincronizar = async () => {
    const r = await fetch("/api/muse-sync/sincronizar", { method: "POST", credentials: "include" });
    const d = await r.json();
    if (r.ok) { setFila(d.fila ?? []); setMsg(`Sincronizado: ${d.novos} alerta(s) novo(s) na fila.`); carregar(); }
    else setMsg(d.error ?? "Erro ao sincronizar");
  };
  const revogar = async () => { const r = await fetch("/api/muse-sync/revogar", { method: "POST", credentials: "include" }); const d = await r.json(); setConexao(d.conexao); setInstrucao(""); setMsg("Conexão revogada — fila pendente cancelada."); carregar(); };

  return (
    <div>
      <p>A <b>R.U.A. gera o alerta</b> (clima, desastre e mundo, com dados reais e fonte), põe na tua fila e o <b>teu Muse entrega</b> pra ti no canal que tu escolher, sempre com o link da R.U.A. <b>Honesto:</b> só com teu aceite aqui e a instrução colada no teu Muse; sem isso, nada é enviado nem fingido.</p>
      <p>Status: <b>{conexao?.status === "ativa" ? "ATIVA ✅" : conexao?.status === "revogada" ? "revogada" : "aguardando teu aceite"}</b>{conexao?.fila ? ` · fila: ${conexao.fila.pendente ?? 0} pendente(s), ${conexao.fila.entregue_ao_muse ?? 0} entregue(s) ao Muse` : ""}</p>
      <p><b>Entregar no:</b> {CANAIS.map(([v, r]) => (<label key={v} style={{ marginRight: 12 }}><input type="checkbox" checked={canais.includes(v)} onChange={() => alternar(canais, setCanais, v)} /> {r}</label>))}</p>
      <p><b>Assuntos:</b> {CATS.map(([v, r]) => (<label key={v} style={{ marginRight: 12 }}><input type="checkbox" checked={cats.includes(v)} onChange={() => alternar(cats, setCats, v)} /> {r}</label>))}</p>
      {conexao?.status !== "ativa"
        ? <button onClick={aceitar}>✅ Aceito — conectar meu Muse à R.U.A.</button>
        : <><button onClick={sincronizar}>↻ Sincronizar alertas agora</button>{" "}<button onClick={aceitar}>Gerar nova instrução/token</button>{" "}<button onClick={revogar}>Revogar conexão</button></>}
      {instrucao && (<div><p><b>Cola isto no teu Muse</b> (é o aceite do lado dele):</p><textarea readOnly rows={4} value={instrucao} style={{ width: "100%" }} />
        <button onClick={async () => { await navigator.clipboard.writeText(instrucao); setMsg("Instrução copiada — cola no teu Muse."); }}>Copiar instrução</button></div>)}
      {msg && <p>{msg}</p>}
      {fila.length > 0 && (<div><h3>Fila de alertas pro teu Muse</h3>
        {fila.slice(0, 10).map((f) => (<article key={f.id} style={{ borderTop: "1px solid rgba(255,255,255,.15)", padding: "8px 0" }}>
          <b>{f.titulo}</b><br /><small>{f.categoria} · {f.nivel} · {f.status === "pendente" ? "⏳ pendente — teu Muse ainda não buscou" : f.status === "entregue_ao_muse" ? "✅ entregue ao teu Muse" : f.status} · {(f.canais ?? []).join(", ")}</small>
        </article>))}</div>)}
    </div>
  );
}
