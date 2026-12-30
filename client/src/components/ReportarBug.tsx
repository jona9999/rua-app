/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/ReportarBug.tsx
 * O que é: Formulário de reportar bug reutilizável.
 * ✅ PODE ALTERAR textos.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState } from "react";
export default function ReportarBug() {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState("");
  async function enviar() {
    const r = await fetch("/api/bugs", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ descricao: texto, pagina: location.pathname }) });
    setMsg(r.ok ? "Bug enviado pro Jon. Obrigado!" : "Entra na conta pra reportar.");
    if (r.ok) { setTexto(""); setTimeout(() => setAberto(false), 1200); }
  }
  return (
    <>
      <button className="bug-fab" onClick={() => setAberto(!aberto)} aria-label="Reportar bug">Reportar bug</button>
      {aberto && (
        <div className="bug-card">
          <b>Reportar bug</b>
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="O que quebrou? Ex: globo não gira" rows={3} />
          <button disabled={texto.trim().length < 5} onClick={enviar}>Enviar pro Jon</button>
          {msg && <small>{msg}</small>}
        </div>
      )}
    </>
  );
}
