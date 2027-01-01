/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/ReportarBug.tsx
 * O que é: Reportar bug: usuário envia, admin vê a lista; alimenta o aprendizado de erros.
 * ✅ PODE ALTERAR textos.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";
import { useMe } from "@/lib/sessao";
export default function ReportarBug() {
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState("");
  const [bugs, setBugs] = useState<any[]>([]);
  const { data: me } = useMe();
  useEffect(() => { if (!me?.isAdmin) return; fetch("/api/bugs", { credentials: "include" }).then((r) => r.ok ? r.json() : []).then((d) => setBugs(Array.isArray(d) ? d : d.bugs ?? [])).catch(() => {}); }, [me?.isAdmin]);
  async function enviar() {
    const r = await fetch("/api/bugs", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ descricao: texto, pagina: "aba-reportar-bug" }) });
    setMsg(r.ok ? "Bug enviado. O agente de triagem cruza com os erros aprendidos e o Jon corrige." : "Não consegui enviar. Tenta de novo.");
    if (r.ok) setTexto("");
  }
  return (
    <main className="bug-aba">
      <h1>Reportar bug</h1>
      <p>Conta o que quebrou, em qual tela e o que você tentou fazer. Cada relato alimenta o self-healing da R.U.A. pra não repetir o mesmo erro.</p>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={6} placeholder="Ex: no globo, ao tocar num local, não mostra a cidade" />
      <button disabled={texto.trim().length < 5} onClick={enviar}>Enviar relato</button>
      {msg && <p>{msg}</p>}
      {bugs.length > 0 && <section><h2>Relatos recebidos (admin)</h2>{bugs.map((b: any) => <article key={b.id}><b>{b.autor}</b> · {b.pagina}<p>{b.descricao}</p></article>)}</section>}
      <a href="/feed">← Voltar pro feed</a>
    </main>
  );
}
