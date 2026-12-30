/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/Configuracoes.tsx
 * O que é: Bloco de configurações reutilizável.
 * ✅ PODE ALTERAR visual.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";
import { Clock, Gauge, Type } from "lucide-react";
import { MODOS_GRAFICOS, aplicarGraficos, useGraficos } from "@/lib/graficos";
import {
  FUSOS_BRASIL, agoraFormatado, fusoAtual, rotuloFuso, salvarConfigTempo, useTempo,
} from "@/lib/tempo";
import { FONTES_DISPLAY, aplicarFonte, useFonte } from "@/lib/fonte";

/** Configurações da pessoa: horário manual/automático e fonte display.
 *  Tudo fica salvo no aparelho (Memória) e vale pro app inteiro. */
export default function Configuracoes() {
  const tempo = useTempo();
  const fonteAtual = useFonte();
  const { modo: modoGfx, nivel: nivelGfx } = useGraficos();
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 20000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="cfg">
      <div className="cfg-bloco">
        <h3><Clock aria-hidden /> Horário</h3>
        <p className="cfg-agora">
          Agora: <b>{agoraFormatado(tempo)}</b> · {rotuloFuso(tempo)} ({fusoAtual(tempo)})
          {tempo.modo === "automatico" ? " · automático do aparelho" : " · definido manualmente"}
        </p>
        <div className="cfg-linha" role="group" aria-label="Modo do horário">
          <button type="button" aria-pressed={tempo.modo === "manual"}
            className={tempo.modo === "manual" ? "ativo" : ""}
            onClick={() => salvarConfigTempo({ ...tempo, modo: "manual" })}>Manual</button>
          <button type="button" aria-pressed={tempo.modo === "automatico"}
            className={tempo.modo === "automatico" ? "ativo" : ""}
            onClick={() => salvarConfigTempo({ ...tempo, modo: "automatico" })}>Automático (aparelho)</button>
          <button type="button" aria-pressed={tempo.formato === "12h"}
            className={tempo.formato === "12h" ? "ativo" : ""}
            onClick={() => salvarConfigTempo({ ...tempo, formato: tempo.formato === "24h" ? "12h" : "24h" })}>
            {tempo.formato === "24h" ? "24h" : "12h"}
          </button>
        </div>
        <label className="cfg-select">
          Fuso horário
          <select value={tempo.fuso} disabled={tempo.modo === "automatico"}
            onChange={(e) => salvarConfigTempo({ ...tempo, modo: "manual", fuso: e.target.value })}>
            {FUSOS_BRASIL.map((f) => <option key={f.id} value={f.id}>{f.rotulo}</option>)}
          </select>
        </label>
        <p className="cfg-nota">Vale pro globo, feed, clima, mar e Jarvis. O UTC do modelo continua só como detalhe técnico.</p>
      </div>

      <div className="cfg-bloco">
        <h3><Gauge aria-hidden /> Qualidade gráfica</h3>
        <p className="cfg-agora">Agora: <b>{nivelGfx}</b>{modoGfx === "automatico" ? " (automático pelo aparelho)" : ""}</p>
        <div className="cfg-linha" role="group" aria-label="Qualidade gráfica">
          {MODOS_GRAFICOS.map((m) => (
            <button key={m.id} type="button" aria-pressed={modoGfx === m.id}
              className={modoGfx === m.id ? "ativo" : ""} title={m.descricao}
              onClick={() => aplicarGraficos(m.id)}>{m.nome}</button>
          ))}
        </div>
        <p className="cfg-nota">Eco deixa mais leve e rápido (menos partículas, brilho e blur). Ultra deixa mais bonito (mais partículas, LED e 3D). Vale na hora, sem recarregar.</p>
      </div>

      <div className="cfg-bloco">
        <h3><Type aria-hidden /> Fonte dos títulos</h3>
        <p className="cfg-nota">Bonita e diferente, sem ser simples demais nem redesenhada. Toque pra aplicar e comparar:</p>
        <div className="cfg-fontes">
          {FONTES_DISPLAY.map((f) => (
            <button key={f.id} type="button" aria-pressed={fonteAtual === f.id}
              className={fonteAtual === f.id ? "ativo" : ""} onClick={() => aplicarFonte(f.id)}>
              <span className="cfg-fonte-exemplo" style={{ fontFamily: f.pilha }}>R.U.A. — Rede Urbana de Ação</span>
              <small><b>{f.nome}</b> · {f.descricao}</small>
            </button>
          ))}
        </div>
        <p className="cfg-nota">Texto corrido em Sora e dados em JetBrains Mono, pra leitura fácil no celular.</p>
      </div>
    </div>
  );
}
