/**
 * EXPLICAÇÃO DIDÁTICA — client/src/lib/graficos.ts
 * O que é: Modos de qualidade gráfica e parâmetros por aparelho.
 * ✅ PODE ALTERAR limites com teste no celular.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";

/** Qualidade gráfica escolhível: beleza x performance, salvo no aparelho. */
export type ModoGraficos = "automatico" | "eco" | "equilibrado" | "ultra";
export type NivelGraficos = "eco" | "equilibrado" | "ultra";
const CHAVE = "rua-graficos-v1";

export const MODOS_GRAFICOS: Array<{ id: ModoGraficos; nome: string; descricao: string }> = [
  { id: "automatico", nome: "Automático", descricao: "Escolhe pelo aparelho (recomendado)" },
  { id: "eco", nome: "Eco / Leve", descricao: "Mais rápido, economiza bateria" },
  { id: "equilibrado", nome: "Equilibrado", descricao: "Bonito e leve pro dia a dia" },
  { id: "ultra", nome: "Ultra", descricao: "Máximo brilho, partículas e 3D" },
];

export function lerModoGraficos(): ModoGraficos {
  try {
    const salvo = window.localStorage.getItem(CHAVE);
    return MODOS_GRAFICOS.some((m) => m.id === salvo) ? (salvo as ModoGraficos) : "automatico";
  } catch { return "automatico"; }
}

export function nivelGraficos(modo = lerModoGraficos()): NivelGraficos {
  if (modo !== "automatico") return modo;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "eco";
  const nucleos = navigator.hardwareConcurrency || 4;
  const memoria = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
  if (nucleos <= 4 || memoria <= 2) return "eco";
  if (nucleos >= 8 && memoria >= 6 && (window.devicePixelRatio || 1) >= 2) return "ultra";
  return "equilibrado";
}

export function aplicarGraficos(modo: ModoGraficos) {
  const nivel = nivelGraficos(modo);
  document.documentElement.classList.remove("gfx-eco", "gfx-equilibrado", "gfx-ultra");
  document.documentElement.classList.add(`gfx-${nivel}`);
  try { window.localStorage.setItem(CHAVE, modo); } catch { /* sem persistência */ }
  window.dispatchEvent(new CustomEvent("ruaGraficos", { detail: modo }));
}

export function useGraficos(): { modo: ModoGraficos; nivel: NivelGraficos } {
  const [modo, setModo] = useState<ModoGraficos>(() => lerModoGraficos());
  useEffect(() => {
    aplicarGraficos(lerModoGraficos());
    const aoMudar = () => setModo(lerModoGraficos());
    window.addEventListener("ruaGraficos", aoMudar);
    return () => window.removeEventListener("ruaGraficos", aoMudar);
  }, []);
  return { modo, nivel: nivelGraficos(modo) };
}

/** Parâmetros por nível pros canvas/3D. */
export function parametrosGraficos(nivel = nivelGraficos()) {
  return {
    eco: { dpr: 1, particulas: 90, estrelas: 120, satelites: 1, trilhas: 0.5 },
    equilibrado: { dpr: 1.5, particulas: 280, estrelas: 300, satelites: 2, trilhas: 1 },
    ultra: { dpr: 2, particulas: 560, estrelas: 600, satelites: 3, trilhas: 1.6 },
  }[nivel];
}
