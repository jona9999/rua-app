/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/GraficoSeletor.tsx
 * O que é: Seletor de qualidade gráfica Eco/Equilibrado/Ultra.
 * ✅ PODE ALTERAR rótulos.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState } from "react";
import { Gauge } from "lucide-react";
import { MODOS_GRAFICOS, aplicarGraficos, useGraficos } from "@/lib/graficos";

/** Seletor compacto de qualidade gráfica: ícone + modo atual, expande ao tocar. */
export default function GraficoSeletor() {
  const { modo, nivel } = useGraficos();
  const [aberto, setAberto] = useState(false);
  return (
    <div className="gfx-seletor" role="group" aria-label="Qualidade gráfica">
      <button type="button" className="gfx-atual" aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)} title="Qualidade gráfica">
        <Gauge aria-hidden /> Gráficos: <b>{nivel}</b>
      </button>
      {aberto && MODOS_GRAFICOS.map((m) => (
        <button key={m.id} type="button" aria-pressed={modo === m.id}
          className={modo === m.id ? "ativo" : ""} title={m.descricao}
          onClick={() => { aplicarGraficos(m.id); setAberto(false); }}>{m.nome.split(" ")[0]}</button>
      ))}
    </div>
  );
}
