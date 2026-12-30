/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Denuncias.tsx
 * O que é: Denúncia por assunto roteada ao órgão certo da cidade; violência doméstica sigilosa fora do feed.
 * ⛔ NÃO MEXER no sigilo; ⚠️ e-mail de órgão só oficial verificado, nunca inventado.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState } from "react";
import { AlertTriangle, BookOpen, Bus, HeartPulse, Leaf, Lightbulb, ShieldAlert, Wrench } from "lucide-react";
import BottomNav from "@/components/BottomNav";

const CATEGORIAS = [
  { id: "infraestrutura", rotulo: "Infraestrutura / buraqueira", orgaos: ["secretaria", "camara"], Icon: Wrench, publico: true, desc: "Buraco, rua, ponte, obra parada" },
  { id: "violencia_domestica", rotulo: "Violência doméstica", orgaos: ["delegacia_mulher"], Icon: ShieldAlert, publico: false, desc: "Sigiloso. Não vai pro feed público." },
  { id: "negligencia_medica", rotulo: "Negligência médica / saúde", orgaos: ["saude"], Icon: HeartPulse, publico: false, desc: "Hospital, UBS, atendimento negado" },
  { id: "iluminacao_limpeza", rotulo: "Iluminação e limpeza", orgaos: ["secretaria", "camara"], Icon: Lightbulb, publico: true, desc: "Poste apagado, lixo, entulho" },
  { id: "meio_ambiente", rotulo: "Meio ambiente", orgaos: ["meio_ambiente", "camara"], Icon: Leaf, publico: true, desc: "Desmatamento, queimada, poluição" },
  { id: "educacao", rotulo: "Educação", orgaos: ["educacao", "camara"], Icon: BookOpen, publico: true, desc: "Escola, merenda, transporte escolar" },
  { id: "transporte", rotulo: "Transporte", orgaos: ["transporte", "camara"], Icon: Bus, publico: true, desc: "Ônibus, estrada, sinalização" },
  { id: "seguranca", rotulo: "Segurança", orgaos: ["delegacia"], Icon: AlertTriangle, publico: false, desc: "Crime em andamento é 190" },
] as const;
const ROTULO_ORGAO: Record<string, string> = {
  secretaria: "Secretaria de Infraestrutura (via gabinete da Prefeitura)",
  camara: "Câmara de Vereadores", saude: "Secretaria de Saúde / ouvidoria SUS",
  delegacia_mulher: "Delegacia da Mulher", delegacia: "Delegacia / Polícia",
  meio_ambiente: "Secretaria de Meio Ambiente", educacao: "Secretaria de Educação", transporte: "Secretaria de Transporte",
};

export default function Denuncias() {
  const [cat, setCat] = useState<(typeof CATEGORIAS)[number] | null>(null);
  const [cidade, setCidade] = useState("Souto Soares");
  const [local, setLocal] = useState(""); const [descricao, setDescricao] = useState("");
  const [anonimo, setAnonimo] = useState(false);
  const [orgaos, setOrgaos] = useState<any[] | null>(null);
  const [msg, setMsg] = useState("");

  const buscar = async () => {
    const r = await fetch(`/api/orgaos?cidade=${encodeURIComponent(cidade)}`, { credentials: "include" });
    const j = await r.json().catch(() => ({ orgaos: [] }));
    setOrgaos(j.orgaos ?? []);
  };
  const publicar = async () => {
    if (!cat?.publico) return;
    const r = await fetch("/api/publicacoes", { method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texto: `${cat.rotulo}: ${descricao}`, categoria: "infraestrutura", local: `${local} - ${cidade}` }) });
    setMsg(r.ok ? "Publicado no feed e pronto pra encaminhar ao órgão abaixo." : "Erro ao publicar.");
    if (r.ok) buscar();
  };
  const enviarEmail = (o: any) => {
    const assunto = `Denúncia — ${cat?.rotulo} — ${cidade} (R.U.A.)`;
    const corpo = `Olá, ${ROTULO_ORGAO[o.orgao] || o.orgao} de ${cidade}.\n\n${descricao}\n\nLocal: ${local || cidade}\n${anonimo ? "Denúncia anônima enviada pela R.U.A. — Rede Urbana de Ação." : "Denúncia enviada pela R.U.A. — Rede Urbana de Ação."}\nSolicito providências e retorno.`;
    location.href = `mailto:${o.email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
  };

  return (
    <main className="com-wrap">
      <header className="com-head"><h1>Denúncias</h1></header>
      <p className="com-vazio">Escolhe o assunto: a R.U.A. roteia pro órgão certo da cidade denunciada, com email oficial quando existe.</p>
      <div className="den-grid">
        {CATEGORIAS.map((c) => (
          <button key={c.id} className={`den-cat ${cat?.id === c.id ? "on" : ""}`} onClick={() => { setCat(c); setOrgaos(null); setMsg(""); }} data-testid={`denuncia-${c.id}`}>
            <c.Icon aria-hidden /><b>{c.rotulo}</b><small>{c.desc}</small>
          </button>
        ))}
      </div>
      {cat?.id === "violencia_domestica" && (
        <section className="den-emergencia" role="alert">
          <b>🚨 Em perigo agora? Liga 190 (Polícia).</b>
          <span>Central de Atendimento à Mulher: <a href="tel:180">Ligue 180</a> (grátis, sigiloso, 24h).</span>
          <span>Esta denúncia <b>não</b> vai pro feed público. Sua segurança vem primeiro.</span>
        </section>
      )}
      {cat?.id === "seguranca" && (
        <section className="den-emergencia" role="alert"><b>🚨 Crime acontecendo agora? Liga <a href="tel:190">190</a>.</b></section>
      )}
      {cat && (
        <section className="com-form">
          <input placeholder="Cidade denunciada" value={cidade} onChange={(e) => setCidade(e.target.value)} />
          <input placeholder="Local / endereço do problema" value={local} onChange={(e) => setLocal(e.target.value)} />
          <textarea placeholder="Descreve o problema…" value={descricao} maxLength={2000} onChange={(e) => setDescricao(e.target.value)} />
          {!cat.publico && (
            <label className="den-anonimo"><input type="checkbox" checked={anonimo} onChange={(e) => setAnonimo(e.target.checked)} /> Denúncia anônima (sem meu nome no email)</label>
          )}
          {cat.publico && <button className="com-criar" onClick={publicar} disabled={descricao.trim().length < 5}>Publicar no feed + encaminhar</button>}
          <button className="com-criar" onClick={buscar} disabled={descricao.trim().length < 5}>Ver órgão responsável</button>
          {msg && <p className="com-vazio">{msg}</p>}
          {orgaos && cat.orgaos.map((tipo) => {
            const o = orgaos.find((x) => x.orgao === tipo);
            if (!o?.email) return (
              <p key={tipo} className="com-vazio">{ROTULO_ORGAO[tipo]} de {cidade}: email oficial não encontrado
                {o?.site ? <> — <a href={o.site} target="_blank" rel="noreferrer">site/ouvidoria oficial</a></> : ""}
                {tipo === "delegacia_mulher" && <> · <a href="tel:180">Ligue 180</a> · emergência <a href="tel:190">190</a></>}
                {tipo === "delegacia" && <> · emergência <a href="tel:190">190</a></>}
              </p>
            );
            return <button key={tipo} className="den-enviar" onClick={() => enviarEmail(o)}>✉ Enviar para {ROTULO_ORGAO[tipo]} ({o.email})</button>;
          })}
          {orgaos && <small className="com-vazio">Abre seu app de email com tudo pronto — quem envia é você. A R.U.A. não finge envio automático.</small>}
        </section>
      )}
      <BottomNav />
    </main>
  );
}
