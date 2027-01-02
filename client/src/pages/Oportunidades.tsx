/**
 * EXPLICAÇÃO DIDÁTICA — Oportunidades.tsx
 * Mural da cidade: contratante procura, profissional oferece, comércio
 * divulga. Interesse notifica o autor e chama no bate-papo. Sem pagamento
 * no app; combine direto e com cuidado.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import BottomNav from "@/components/BottomNav";

const TIPOS = [["", "Tudo"], ["contratante", "Contratante procura"], ["profissional", "Profissional oferece"], ["comercio", "Comércio divulga"]] as const;
const ROTULO: Record<string, string> = { contratante: "CONTRATANTE PROCURA", profissional: "PROFISSIONAL OFERECE", comercio: "COMÉRCIO" };
const CATS = ["mecanica", "construcao", "eletrica", "encanamento", "limpeza", "transporte", "tecnologia", "aulas", "beleza", "alimentacao", "agro", "comercio", "outros"];

export default function Oportunidades() {
  const qc = useQueryClient();
  const [tipo, setTipo] = useState(""); const [busca, setBusca] = useState(""); const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ tipo: "contratante", titulo: "", descricao: "", categoria: "outros", cidade: "", bairro: "", preco: "", contato: "" });
  const { data, isError } = useQuery<any[]>({ queryKey: [`/api/oportunidades?tipo=${tipo}&q=${encodeURIComponent(busca)}`] });
  const post = async (url: string, body?: unknown, method = "POST") => {
    const r = await fetch(url, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error ?? "Não deu certo"); return d;
  };
  const publicar = useMutation({ mutationFn: () => post("/api/oportunidades", form),
    onSuccess: () => { setMsg("Publicado ✅ Quem tiver interesse te chama no bate-papo."); setForm({ ...form, titulo: "", descricao: "" }); qc.invalidateQueries(); },
    onError: (e: Error) => setMsg(e.message) });
  const interesse = useMutation({ mutationFn: async (op: any) => {
      const d = await post(`/api/oportunidades/${op.id}/interesse`);
      await post("/api/chat/conversas", { tipo: "dm", membros: [d.autor] }).catch(() => null);
      return d; },
    onSuccess: () => { setMsg("Interesse registrado ✅ Abre o bate-papo pra conversar."); qc.invalidateQueries(); },
    onError: (e: Error) => setMsg(e.message) });
  const encerrar = useMutation({ mutationFn: (id: string) => post(`/api/oportunidades/${id}/encerrar`, undefined, "PATCH"),
    onSuccess: () => { setMsg("Publicação encerrada."); qc.invalidateQueries(); } });

  return (
    <main className="bug-aba">
      <h1>Oportunidades</h1>
      <p>Contratante procura profissional, profissional oferece serviço e comércio divulga — tudo na tua cidade. Sem pagamento no app: combina direto, com cuidado.</p>
      {isError && <p><a href="/cadastro">Entrar ou criar conta →</a></p>}
      {msg && <p role="status">{msg}</p>}
      <section><h2>Publicar</h2>
        <label>Tipo<select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
          <option value="contratante">Sou contratante — procuro profissional</option>
          <option value="profissional">Sou profissional — ofereço serviço</option>
          <option value="comercio">Sou comércio — quero divulgar</option></select></label>
        <label>Título<input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} placeholder="Ex.: Preciso de mecânico pra trocar embreagem" maxLength={100} /></label>
        <label>Descrição<textarea value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} rows={3} maxLength={1000} placeholder="Detalhes, prazo, experiência…" /></label>
        <label>Categoria<select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>{CATS.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <label>Cidade<input value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} /></label>
        <label>Bairro<input value={form.bairro} onChange={(e) => setForm({ ...form, bairro: e.target.value })} /></label>
        <label>Preço / faixa (opcional)<input value={form.preco} onChange={(e) => setForm({ ...form, preco: e.target.value })} placeholder="Ex.: a combinar, R$ 150/dia" /></label>
        <label>Contato público (opcional)<input value={form.contato} onChange={(e) => setForm({ ...form, contato: e.target.value })} placeholder="Só se quiser mostrar pra todo mundo" /></label>
        <button disabled={publicar.isPending} onClick={() => publicar.mutate()}>Publicar oportunidade</button>
      </section>
      <section><h2>Mural</h2>
        <div>{TIPOS.map(([v, r]) => <button key={v} onClick={() => setTipo(v)} aria-pressed={tipo === v}>{r}</button>)}</div>
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar serviço, comércio…" />
        {(data ?? []).map((op) => (
          <article key={op.id} style={{ borderTop: "1px solid rgba(255,255,255,.15)", padding: "12px 0" }}>
            <small>{ROTULO[op.tipo]} · {op.categoria}{op.cidade ? ` · ${op.cidade}${op.bairro ? "/" + op.bairro : ""}` : ""}</small>
            <h3>{op.titulo}</h3><p>{op.descricao}</p>
            <p><small>por @{op.autor}{op.preco ? ` · ${op.preco}` : ""}{op.contato ? ` · contato: ${op.contato}` : ""} · {op.interessados} interessado(s)</small></p>
            {op.minha
              ? <button onClick={() => encerrar.mutate(op.id)}>Encerrar minha publicação</button>
              : <><button disabled={op.euInteresse} onClick={() => interesse.mutate(op)}>{op.euInteresse ? "Interesse registrado ✅" : "Tenho interesse"}</button>{" "}<a href="/batepapo">Chamar no bate-papo →</a></>}
          </article>
        ))}
        {!data?.length && !isError && <p>Nenhuma oportunidade ainda — publica a primeira da tua cidade.</p>}
      </section>
      <BottomNav />
    </main>
  );
}
