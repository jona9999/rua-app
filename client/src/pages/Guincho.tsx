/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Guincho.tsx
 * O que é: Conceito futuro de guincho: só simulação, sem pagamento nem despacho real.
 * ⛔ NÃO ativar cobrança/despacho sem decisão do Jon.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft, BadgeCheck, Car, CheckCircle2, CreditCard, Instagram, MapPin,
  Navigation, ShieldCheck, Truck, Wrench,
} from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { Creditos } from "@/pages/Apresentacao";

const oficinasExemplo = [
  { id: "a", nome: "Oficina parceira A (exemplo)", detalhe: "Mecânica geral · avaliação simulada" },
  { id: "b", nome: "Oficina parceira B (exemplo)", detalhe: "Elétrica e suspensão · avaliação simulada" },
  { id: "depois", nome: "Escolher depois", detalhe: "O guincho leva e você decide o destino com calma" },
];

const etapas = [
  "Pedido criado (simulação)",
  "Guincho a caminho (simulação)",
  "Carro coletado (simulação)",
  "A caminho da oficina (simulação)",
  "Entregue na oficina (simulação)",
];

export default function Guincho() {
  const [origem, setOrigem] = useState("");
  const [oficina, setOficina] = useState("depois");
  const [km, setKm] = useState(8);
  const [etapa, setEtapa] = useState(-1);

  // Valor apenas ilustrativo para demonstrar a transparência do orçamento.
  const orcamentoSimulado = useMemo(() => 90 + km * 6, [km]);

  return (
    <div className="gui">
      <style>{css}</style>
      <header className="gui-topbar">
        <Link href="/apresentacao" className="gui-back"><ArrowLeft aria-hidden /> Apresentação</Link>
        <span className="gui-tag">EM BREVE · CONCEITO</span>
      </header>

      <main className="gui-main">
        <p className="gui-eyebrow">R.U.A. · MOBILIDADE</p>
        <h1><Truck aria-hidden /> Guincho sob demanda</h1>
        <p className="gui-lead">
          Quebrou na rua? A ideia é simples, tipo um “Uber do guincho”: você pede, o guincho busca seu carro,
          leva até a <strong>oficina que você escolher</strong>, você acompanha no mapa e paga a viagem no app,
          com preço fechado antes de confirmar. <strong>Isso aqui é um protótipo visual</strong> — ainda não chama
          guincho de verdade, não cobra nada e nenhum motorista está online.
        </p>

        <section className="gui-card" aria-labelledby="gui-pedido">
          <h2 id="gui-pedido"><MapPin aria-hidden /> 1 · Onde o carro está?</h2>
          <label className="gui-label" htmlFor="gui-origem">Local de coleta (protótipo: só texto, sem GPS real)</label>
          <input
            id="gui-origem"
            className="gui-input"
            placeholder="Ex.: Av. Principal, perto do posto"
            value={origem}
            onChange={(e) => setOrigem(e.target.value)}
          />
        </section>

        <section className="gui-card" aria-labelledby="gui-oficina">
          <h2 id="gui-oficina"><Wrench aria-hidden /> 2 · Levar pra qual oficina?</h2>
          <p className="gui-note">
            A escolha é sempre sua. No futuro, oficinas parceiras verificadas aparecem aqui — e se alguma
            oficina for do próprio criador do app, isso será avisado com transparência na tela.
          </p>
          <div className="gui-options" role="radiogroup" aria-label="Escolher oficina (exemplos)">
            {oficinasExemplo.map((o) => (
              <button
                key={o.id}
                role="radio"
                aria-checked={oficina === o.id}
                className={oficina === o.id ? "gui-option on" : "gui-option"}
                onClick={() => setOficina(o.id)}
              >
                <strong>{o.nome}</strong>
                <span>{o.detalhe}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="gui-card" aria-labelledby="gui-preco">
          <h2 id="gui-preco"><CreditCard aria-hidden /> 3 · Orçamento transparente</h2>
          <label className="gui-label" htmlFor="gui-km">Distância estimada: <strong>{km} km</strong></label>
          <input
            id="gui-km"
            type="range"
            min={1}
            max={60}
            value={km}
            onChange={(e) => setKm(Number(e.target.value))}
            className="gui-range"
          />
          <div className="gui-quote">
            <span>EXEMPLO SIMULADO</span>
            <strong>R$ {orcamentoSimulado.toFixed(2).replace(".", ",")}</strong>
            <small>Valor ilustrativo (base + km) só pra mostrar o formato. Preço real só existirá com parceiros e tabela fechada antes da confirmação.</small>
          </div>
          <button className="gui-btn" disabled aria-disabled="true">
            <CreditCard aria-hidden /> Pagar e chamar guincho — em breve
          </button>
          <p className="gui-note">Pagamento real, despacho e motoristas parceiros entram numa fase futura, com provedor de pagamento, verificação de prestadores, regras de cancelamento, seguro e responsabilidade definidos.</p>
        </section>

        <section className="gui-card" aria-labelledby="gui-acompanhar">
          <h2 id="gui-acompanhar"><Navigation aria-hidden /> 4 · Acompanhar a viagem</h2>
          <ol className="gui-timeline">
            {etapas.map((label, i) => (
              <li key={label} className={i <= etapa ? "done" : ""}>
                {i <= etapa ? <CheckCircle2 aria-hidden /> : <Car aria-hidden />}
                <span>{label}</span>
              </li>
            ))}
          </ol>
          <button
            className="gui-btn gui-btn-ghost"
            onClick={() => setEtapa((e) => Math.min(e + 1, etapas.length - 1))}
            disabled={etapa >= etapas.length - 1}
          >
            {etapa < 0 ? "Simular pedido" : etapa >= etapas.length - 1 ? "Simulação concluída" : "Simular próxima etapa"}
          </button>
          {etapa >= 0 && (
            <button className="gui-btn gui-btn-ghost" onClick={() => setEtapa(-1)}>Reiniciar simulação</button>
          )}
        </section>

        <section className="gui-card gui-safety" aria-labelledby="gui-seguranca">
          <h2 id="gui-seguranca"><ShieldCheck aria-hidden /> Segurança antes de lançar</h2>
          <ul>
            <li><BadgeCheck aria-hidden /> Guincheiros e oficinas verificados (documento, placa, avaliação).</li>
            <li><BadgeCheck aria-hidden /> Preço fechado antes, sem surpresa; cancelamento com regra clara.</li>
            <li><BadgeCheck aria-hidden /> Seguro e responsabilidade pelo veículo definidos em contrato.</li>
            <li><BadgeCheck aria-hidden /> Pagamento por provedor oficial, com comprovante — nunca “pix pra desconhecido”.</li>
          </ul>
        </section>

        <footer className="gui-footer">
          <p>Protótipo conceitual do módulo de guincho da R.U.A. Nenhum serviço real é prestado nesta tela.</p>
          <Creditos />
          <p className="gui-insta"><Instagram aria-hidden /> Acompanhe: @r.u.a.a.i e @jonqls</p>
        </footer>
      </main>

      <BottomNav />
    </div>
  );
}

const css = `
.gui{min-height:100vh;background:radial-gradient(900px 460px at 50% -10%,rgba(251,191,36,.12),transparent 60%),radial-gradient(800px 400px at 90% 25%,rgba(45,212,191,.12),transparent 60%),#06121a;color:#e6f4f2;font-family:'Inter',system-ui,sans-serif;padding:0 20px 110px}
.gui *{box-sizing:border-box}
.gui-topbar{position:sticky;top:0;z-index:30;display:flex;align-items:center;justify-content:space-between;padding:14px 4px;background:rgba(6,18,26,.88);backdrop-filter:blur(10px);border-bottom:1px solid rgba(94,185,183,.18)}
.gui-back{display:inline-flex;align-items:center;gap:6px;color:#9be9db;text-decoration:none;font-size:13px;font-weight:600}
.gui-back svg{width:16px;height:16px}
.gui-tag{font-size:10px;font-weight:900;letter-spacing:.14em;color:#06231f;background:linear-gradient(90deg,#fbbf24,#f59e0b);border-radius:999px;padding:4px 11px}
.gui-main{max-width:820px;margin:0 auto;padding-top:40px}
.gui-eyebrow{letter-spacing:.22em;font-size:11px;font-weight:800;color:#fbbf24;margin:0 0 10px}
.gui h1{display:flex;align-items:center;gap:14px;font-size:clamp(30px,6vw,46px);margin:0 0 16px;color:#fffbeb}
.gui h1 svg{width:40px;height:40px;color:#fbbf24}
.gui-lead{color:#b9d8d5;line-height:1.7;font-size:16px;margin:0 0 28px}
.gui-card{border:1px solid rgba(94,185,183,.22);border-radius:20px;padding:22px;background:linear-gradient(160deg,rgba(13,42,52,.85),rgba(6,24,34,.92));margin-bottom:16px}
.gui-card h2{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:18px;color:#ecfeff}
.gui-card h2 svg{width:21px;height:21px;color:#2dd4bf}
.gui-label{display:block;font-size:13px;color:#9fc6c2;margin-bottom:8px}
.gui-input{width:100%;padding:13px 15px;border-radius:13px;border:1px solid rgba(94,185,183,.4);background:rgba(4,18,26,.8);color:#ecfeff;font-size:15px}
.gui-input:focus-visible{outline:2px solid #2dd4bf;outline-offset:2px}
.gui-note{color:#93b8b4;font-size:13.5px;line-height:1.65;margin:0 0 14px}
.gui-options{display:grid;gap:10px}
.gui-option{text-align:left;border:1px solid rgba(94,185,183,.3);border-radius:15px;padding:14px 16px;background:rgba(8,32,42,.7);color:#dff9f7;cursor:pointer;display:grid;gap:3px}
.gui-option span{color:#93b8b4;font-size:13px}
.gui-option.on{border-color:#fbbf24;background:rgba(66,45,5,.4);box-shadow:0 0 22px rgba(251,191,36,.15)}
.gui-range{width:100%;accent-color:#fbbf24}
.gui-quote{display:grid;gap:4px;border:1px dashed rgba(251,191,36,.55);border-radius:16px;padding:16px;margin:14px 0;background:rgba(66,45,5,.28)}
.gui-quote span{font-size:9.5px;font-weight:900;letter-spacing:.14em;color:#fbbf24}
.gui-quote strong{font-size:30px;color:#fffbeb}
.gui-quote small{color:#d8c9a3;line-height:1.55}
.gui-btn{display:inline-flex;align-items:center;gap:8px;padding:13px 20px;border-radius:999px;border:1px solid rgba(94,234,212,.5);background:rgba(16,59,61,.5);color:#dff9f7;font-weight:800;font-size:14px;cursor:pointer;margin-right:10px}
.gui-btn svg{width:16px;height:16px}
.gui-btn:disabled{opacity:.45;cursor:not-allowed}
.gui-btn-ghost{background:transparent}
.gui-timeline{list-style:none;margin:0 0 16px;padding:0;display:grid;gap:10px}
.gui-timeline li{display:flex;align-items:center;gap:11px;color:#7fa8a5;font-size:14.5px}
.gui-timeline li svg{width:19px;height:19px;flex:none}
.gui-timeline li.done{color:#a7f3d0}
.gui-timeline li.done svg{color:#2dd4bf}
.gui-safety ul{list-style:none;margin:0;padding:0;display:grid;gap:11px}
.gui-safety li{display:flex;gap:11px;align-items:flex-start;color:#b9d8d5;line-height:1.6;font-size:14.5px}
.gui-safety li svg{flex:none;width:19px;height:19px;color:#fbbf24;margin-top:2px}
.gui-footer{text-align:center;margin-top:34px;border-top:1px solid rgba(94,185,183,.2);padding-top:22px}
.gui-footer p{color:#7fa8a5;font-size:12.5px;line-height:1.7}
.gui-insta{display:flex;align-items:center;justify-content:center;gap:7px}
.gui-insta svg{width:15px;height:15px;color:#2dd4bf}
.apr-credits{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center}
.apr-credits span{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#6e999d}
.apr-credits a{display:inline-flex;align-items:center;gap:6px;color:#dff9f7;text-decoration:none;font-weight:700;font-size:13px;border:1px solid rgba(78,184,174,.45);border-radius:999px;padding:6px 12px;background:rgba(16,59,61,.5)}
.apr-credits a svg{width:15px;height:15px;color:#2dd4bf}
`;
