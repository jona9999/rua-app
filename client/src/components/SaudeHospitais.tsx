/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/SaudeHospitais.tsx
 * O que é: faltas de saúde por hospital/UBS registradas pela comunidade
 * (medicamento, equipamento, infraestrutura), denúncia à Secretaria de Saúde.
 * ⚠️ CUIDADO: sem dado inventado e sem nome de paciente/prontuário.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";
import { HeartPulse, Mail, Pill, Stethoscope, Building2, CheckCircle2 } from "lucide-react";

type Falta = {
  id: string; hospital: string; cidade: string; tipo: string; item: string;
  descricao?: string; gravidade: string; status: string; autor: string; meu: boolean; createdAt: string;
};
const TIPOS = [
  { id: "medicamento", rotulo: "Medicamento", Icon: Pill },
  { id: "equipamento", rotulo: "Equipamento", Icon: Stethoscope },
  { id: "infraestrutura", rotulo: "Infraestrutura", Icon: Building2 },
  { id: "outro", rotulo: "Outro", Icon: HeartPulse },
] as const;

const api = async (url: string, opts?: RequestInit) => {
  const r = await fetch(url, { headers: { "Content-Type": "application/json" }, ...opts });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Erro");
  return j;
};

export default function SaudeHospitais() {
  const [faltas, setFaltas] = useState<Falta[]>([]);
  const [hospital, setHospital] = useState("");
  const [cidade, setCidade] = useState("Souto Soares");
  const [tipo, setTipo] = useState<string>("medicamento");
  const [item, setItem] = useState("");
  const [descricao, setDescricao] = useState("");
  const [gravidade, setGravidade] = useState("media");
  const [filtro, setFiltro] = useState("todas");
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");

  const carregar = () => api("/api/saude-faltas").then(setFaltas).catch((e) => setErro(e.message));
  useEffect(() => { carregar(); }, []);

  const registrar = async () => {
    setErro(""); setMsg("");
    try {
      await api("/api/saude-faltas", { method: "POST", body: JSON.stringify({ hospital, cidade, tipo, item, descricao, gravidade }) });
      setItem(""); setDescricao(""); setMsg("Falta registrada. Obrigado por avisar a comunidade.");
      carregar();
    } catch (e: any) { setErro(e.message); }
  };
  const resolver = async (f: Falta) => {
    await api(`/api/saude-faltas/${f.id}`, { method: "PATCH", body: JSON.stringify({ status: f.status === "resolvida" ? "aberta" : "resolvida" }) }).catch((e) => setErro(e.message));
    carregar();
  };
  const denunciar = async (f: Falta) => {
    let email = "";
    try {
      const r = await api(`/api/orgaos?cidade=${encodeURIComponent(f.cidade)}`);
      email = r.orgaos?.find((o: any) => o.orgao === "saude")?.email ?? "";
    } catch {}
    const assunto = encodeURIComponent(`Falta registrada na R.U.A. — ${f.hospital} (${f.cidade})`);
    const corpo = encodeURIComponent(
      `Olá, Secretaria de Saúde de ${f.cidade}.\n\nRegistro feito pela comunidade na R.U.A. — Rede Urbana de Ação:\n` +
      `Local: ${f.hospital}\nTipo: ${f.tipo}\nO que está faltando: ${f.item}\n` +
      (f.descricao ? `Detalhes: ${f.descricao}\n` : "") +
      `Gravidade relatada: ${f.gravidade}\nRegistrado em: ${new Date(f.createdAt).toLocaleString("pt-BR")}\n\n` +
      `Pedimos verificação e retorno. Obrigado.`);
    if (!email) { setErro(`Email oficial da Saúde de ${f.cidade} ainda não cadastrado — procura a ouvidoria do SUS (136) ou a Secretaria. Nada foi inventado.`); return; }
    window.location.href = `mailto:${email}?subject=${assunto}&body=${corpo}`;
  };

  const visiveis = faltas.filter((f) => filtro === "todas" || f.tipo === filtro);
  const porHospital = new Map<string, Falta[]>();
  for (const f of visiveis) {
    const chave = `${f.hospital} · ${f.cidade}`;
    porHospital.set(chave, [...(porHospital.get(chave) ?? []), f]);
  }

  return (
    <section className="saude" aria-labelledby="saude-titulo">
      <style>{css}</style>
      <p className="saude-eyebrow">SAÚDE E HOSPITAIS</p>
      <h2 id="saude-titulo"><HeartPulse aria-hidden /> O que está faltando em cada hospital</h2>
      <p className="saude-lead">
        Medicamento, equipamento ou infraestrutura: quem viu a falta, registra aqui por local.
        Nada é inventado — a lista é só o que a comunidade registrou. Não coloque nome de paciente nem prontuário.
        Emergência: SAMU 192.
      </p>
      {erro && <p className="saude-erro" role="alert">{erro}</p>}
      {msg && <p className="saude-ok" role="status">{msg}</p>}

      <div className="saude-form">
        <input placeholder="Hospital / UBS / posto (nome do local)" value={hospital} maxLength={120} onChange={(e) => setHospital(e.target.value)} aria-label="Hospital ou UBS" />
        <input placeholder="Cidade" value={cidade} maxLength={80} onChange={(e) => setCidade(e.target.value)} aria-label="Cidade" />
        <div className="saude-tipos" role="group" aria-label="Tipo de falta">
          {TIPOS.map(({ id, rotulo, Icon }) => (
            <button key={id} className={tipo === id ? "ativo" : ""} onClick={() => setTipo(id)} aria-pressed={tipo === id}>
              <Icon aria-hidden /> {rotulo}
            </button>
          ))}
        </div>
        <input placeholder="O que está faltando? Ex.: dipirona, aparelho de pressão, ar-condicionado da enfermaria" value={item} maxLength={160} onChange={(e) => setItem(e.target.value)} aria-label="O que está faltando" />
        <textarea placeholder="Detalhes (opcional): desde quando, setor, impacto — sem nome de paciente" value={descricao} maxLength={800} onChange={(e) => setDescricao(e.target.value)} aria-label="Detalhes" />
        <label className="saude-grav">Gravidade
          <select value={gravidade} onChange={(e) => setGravidade(e.target.value)}>
            <option value="baixa">Baixa</option><option value="media">Média</option>
            <option value="alta">Alta</option><option value="critica">Crítica</option>
          </select>
        </label>
        <button className="saude-registrar" onClick={registrar} disabled={hospital.trim().length < 3 || item.trim().length < 2}>
          Registrar falta
        </button>
      </div>

      <div className="saude-tipos" role="group" aria-label="Filtrar faltas">
        <button className={filtro === "todas" ? "ativo" : ""} onClick={() => setFiltro("todas")}>Todas ({faltas.length})</button>
        {TIPOS.map(({ id, rotulo }) => (
          <button key={id} className={filtro === id ? "ativo" : ""} onClick={() => setFiltro(id)}>
            {rotulo} ({faltas.filter((f) => f.tipo === id).length})
          </button>
        ))}
      </div>

      {visiveis.length === 0 && <p className="saude-vazio">Nenhuma falta registrada ainda. Viu falta de remédio, equipamento ou problema no prédio? Registra acima.</p>}
      {Array.from(porHospital.entries()).map(([local, lista]) => (
        <article key={local} className="saude-local">
          <h3>{local}</h3>
          {lista.map((f: Falta) => (
            <div key={f.id} className={f.status === "resolvida" ? "saude-falta resolvida" : "saude-falta"}>
              <b>{f.item}</b>
              <small>{TIPOS.find((t) => t.id === f.tipo)?.rotulo ?? f.tipo} · gravidade {f.gravidade} · @{f.autor} · {new Date(f.createdAt).toLocaleDateString("pt-BR")}{f.status === "resolvida" ? " · resolvida" : ""}</small>
              {f.descricao && <p>{f.descricao}</p>}
              <div className="saude-acoes">
                <button onClick={() => denunciar(f)}><Mail aria-hidden /> Denunciar à Secretaria de Saúde</button>
                {f.meu && <button onClick={() => resolver(f)}><CheckCircle2 aria-hidden /> {f.status === "resolvida" ? "Reabrir" : "Marcar resolvida"}</button>}
              </div>
            </div>
          ))}
        </article>
      ))}
    </section>
  );
}

const css = `
.saude{max-width:980px;margin:22px auto;padding:20px;border:1px solid rgba(52,211,153,.4);background:linear-gradient(160deg,rgba(6,30,26,.96),rgba(4,14,22,.98));color:#e6f4f2}
.saude-eyebrow{letter-spacing:.22em;font-size:11px;font-weight:800;color:#34d399;margin:0 0 6px}
.saude h2{display:flex;gap:8px;align-items:center;margin:0 0 8px;font-size:clamp(20px,5vw,30px);text-transform:uppercase;font-style:italic;color:#a7f3d0}
.saude-lead{color:#b9d8d5;line-height:1.5}
.saude-erro{color:#fda4af}.saude-ok{color:#6ee7b7}
.saude-form{display:grid;gap:10px;margin:16px 0}
.saude-form input,.saude-form textarea,.saude-form select{width:100%;box-sizing:border-box;padding:13px;border:1px solid rgba(52,211,153,.35);background:rgba(4,20,18,.9);color:#e6f4f2;font:inherit}
.saude-tipos{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.saude-tipos button{display:inline-flex;gap:6px;align-items:center;padding:10px 12px;border:1px solid rgba(52,211,153,.4);background:transparent;color:#d1fae5;font-weight:700;cursor:pointer}
.saude-tipos button.ativo{background:rgba(52,211,153,.22);border-color:#34d399}
.saude-tipos svg{width:16px;height:16px}
.saude-grav{display:grid;gap:6px;font-weight:700}
.saude-registrar{padding:14px;border:0;background:linear-gradient(90deg,#059669,#22d3ee);color:#04241c;font-weight:900;font-size:16px;cursor:pointer}
.saude-registrar:disabled{opacity:.45}
.saude-vazio{color:#b9d8d5}
.saude-local{margin-top:16px;border-top:1px solid rgba(52,211,153,.25);padding-top:12px}
.saude-local h3{color:#a7f3d0;margin:0 0 10px}
.saude-falta{padding:12px;margin-bottom:10px;border:1px solid rgba(251,146,60,.35);background:rgba(10,32,50,.7);display:grid;gap:4px}
.saude-falta.resolvida{opacity:.55;border-color:rgba(52,211,153,.4)}
.saude-falta small{color:#9fc6c0}.saude-falta p{margin:0;color:#d7ece9}
.saude-acoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.saude-acoes button{display:inline-flex;gap:6px;align-items:center;padding:9px 11px;border:1px solid rgba(103,232,249,.45);background:transparent;color:#a5f3fc;font-weight:700;cursor:pointer}
.saude-acoes svg{width:15px;height:15px}
`;
