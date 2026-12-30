/**
 * EXPLICAÇÃO DIDÁTICA — client/src/lib/fonte.ts
 * O que é: Fonte/tipografia auxiliar.
 * ✅ PODE ALTERAR.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";

/** Tipografia profissional: uma família sans variável, sem fonte decorativa. */
export const FONTES_DISPLAY = [
  { id: "inter", nome: "Inter", pilha: "'Inter Variable', Inter, system-ui, sans-serif", descricao: "Padrão de produto moderno (recomendado)" },
] as const;
export type FonteId = (typeof FONTES_DISPLAY)[number]["id"];
const CHAVE = "rua-fonte-v1";
export const FONTE_PADRAO: FonteId = "inter";
export function lerFonte(): FonteId { return FONTE_PADRAO; }
export function aplicarFonte(_id: FonteId = FONTE_PADRAO) {
  document.documentElement.style.setProperty("--font-logo", FONTES_DISPLAY[0].pilha);
  document.documentElement.style.setProperty("--font-display", FONTES_DISPLAY[0].pilha);
}
export function useFonte(): FonteId {
  const [fonte] = useState<FonteId>(FONTE_PADRAO);
  useEffect(() => { aplicarFonte(); }, []);
  return fonte;
}
