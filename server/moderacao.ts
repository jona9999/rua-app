/**
 * EXPLICAÇÃO DIDÁTICA — server/moderacao.ts
 * O que é: Moderação: filtro de texto, denúncia de conteúdo, fila humana, strikes.
 * ⚠️ CUIDADO: sem IA de imagem, detecção automática não é perfeita.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
/** Moderação em camadas, honesta sobre limites:
 *  1) heurísticas locais pt-BR (texto) — sinalizam pra revisão, não são IA perfeita;
 *  2) autorrotulagem de conteúdo sensível pelo autor;
 *  3) denúncias da comunidade + fila de revisão humana;
 *  4) provedor externo plugável (visão computacional) quando houver chave/contrato.
 *  Conteúdo sinalizado NUNCA entra público automaticamente: fica em revisão/restrito. */
export type StatusPublicacao = "aprovado" | "em_revisao" | "restrito" | "removido";
export type ResultadoModeracao = { status: StatusPublicacao; motivos: string[]; sensivel: boolean };

export interface ProvedorModeracao {
  nome: string;
  analisarMidia?(arquivo: Buffer, tipo: string): Promise<{ sinalizado: boolean; rotulos: string[] }>;
}
/** Sem provedor externo configurado: só heurísticas + revisão humana. */
export const provedorAtual: ProvedorModeracao = { nome: "heurísticas locais + revisão humana" };

const AMEACA = ["vou te matar", "vou matar", "te pego", "bomba", "atentado", "massacre"];
const ODIO = ["odeio negro", "odeio gay", "odeio mulher", "macaco", "viado", "retardado"];
const GRAFICO = ["sangue jorrando", "corpo mutilado", "decapitado", "vísceras", "visceras", "cadáver exposto", "cadaver exposto"];
const SEXUAL = ["nudez", "pornô", "porno", "sexo explícito", "sexo explicito", "menor de idade nu"];
const SPAM = ["ganhe dinheiro fácil", "ganhe dinheiro facil", "clique aqui e ganhe", "pix grátis", "pix gratis"];

function normalizar(t: string) { return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

export function moderarTexto(texto: string): ResultadoModeracao {
  const t = normalizar(texto);
  const motivos: string[] = [];
  let status: StatusPublicacao = "aprovado";
  let sensivel = false;
  const contem = (lista: string[]) => lista.some((p) => t.includes(normalizar(p)));
  if (contem(AMEACA)) { motivos.push("possível ameaça/violência"); status = "em_revisao"; }
  if (contem(ODIO)) { motivos.push("possível discurso de ódio"); status = "em_revisao"; }
  if (contem(GRAFICO)) { motivos.push("descrição gráfica/forte"); status = "em_revisao"; sensivel = true; }
  if (contem(SEXUAL)) { motivos.push("possível conteúdo sexual"); status = "em_revisao"; sensivel = true; }
  if (contem(SPAM)) { motivos.push("possível spam/golpe"); status = "em_revisao"; }
  const links = (texto.match(/https?:\/\//g) || []).length;
  if (links >= 3) { motivos.push("muitos links (spam)"); status = "em_revisao"; }
  const letras = texto.replace(/[^A-Za-zÀ-ÿ]/g, "");
  if (letras.length > 40 && letras.replace(/[^A-ZÀ-Þ]/g, "").length / letras.length > 0.8) {
    motivos.push("texto em caixa alta excessiva"); if (status === "aprovado") status = "em_revisao";
  }
  return { status, motivos, sensivel };
}

export async function moderarPublicacao(entrada: {
  texto: string; sensivelAutor: boolean; midia?: { buffer: Buffer; tipo: string } | null;
}): Promise<ResultadoModeracao> {
  const base = moderarTexto(entrada.texto);
  let { status, motivos, sensivel } = base;
  if (entrada.sensivelAutor) {
    sensivel = true;
    motivos = [...motivos, "autor marcou como sensível"];
    if (status === "aprovado") status = "restrito"; // publica borrado, atrás de aviso
  }
  if (entrada.midia && provedorAtual.analisarMidia) {
    const r = await provedorAtual.analisarMidia(entrada.midia.buffer, entrada.midia.tipo);
    if (r.sinalizado) { status = "em_revisao"; sensivel = true; motivos = [...motivos, ...r.rotulos]; }
  } else if (entrada.midia && sensivel) {
    status = "em_revisao"; // mídia sensível sem provedor de visão: revisão humana primeiro
  }
  return { status, motivos, sensivel };
}

export const DIRETRIZES_RESUMO = [
  "Sem nudez/conteúdo sexual, especialmente envolvendo menores (crime: bloqueio e denúncia às autoridades).",
  "Imagens fortes (acidente, sangue, violência) só com aviso de conteúdo sensível e borrão — ou nem isso, se for gore gratuito.",
  "Sem discurso de ódio, ameaça, assédio ou exposição de dados pessoais de terceiros.",
  "Sem spam, golpe ou desinformação sobre desastres/alertas oficiais.",
  "Denuncie o que passar do limite: a fila de revisão pode restringir, remover e aplicar strikes (pausa/suspensão).",
];
