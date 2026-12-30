/**
 * EXPLICAÇÃO DIDÁTICA — server/gravity.ts
 * O que é: Experimento de gravidade/fluxos (conceito).
 * ⚠️ CUIDADO: não apresentar como física exata sem fonte.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
const CRITICAL_KEYWORDS = [
  "urgente", "perigo", "caído", "caido", "acidente", "grave", "emergência",
  "emergencia", "ferido", "morreu", "morte", "criança", "crianca", "escola",
  "incêndio", "incendio", "explosão", "explosao", "desabamento", "enchente",
  "alagamento", "desabou", "colapso",
];

const HIGH_KEYWORDS = [
  "buraco", "esgoto", "vazamento", "sem luz", "iluminação", "iluminacao",
  "violência", "violencia", "roubo", "assalto", "tráfico", "trafico",
];

export function classifyGravity(type: string, description: string): "critica" | "alta" | "normal" {
  if (type !== "denuncia") return "normal";

  const text = description.toLowerCase();

  if (CRITICAL_KEYWORDS.some((w) => text.includes(w))) return "critica";
  if (HIGH_KEYWORDS.some((w) => text.includes(w))) return "alta";
  return "normal";
}

export function getPoints(type: string, gravity: string): number {
  if (type === "denuncia") {
    if (gravity === "critica") return 30;
    if (gravity === "alta") return 20;
    return 15;
  }
  return 10;
}
