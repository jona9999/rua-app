/**
 * EXPLICAÇÃO DIDÁTICA — client/src/lib/utils.ts
 * O que é: Funções utilitárias pequenas (juntar classes CSS etc.).
 * ✅ PODE ALTERAR.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
