/**
 * EXPLICAÇÃO DIDÁTICA — server/agentes.ts
 * O que é: Agentes internos + RAG: busca na memória do projeto (erros, segurança, relatório) e MCP só admin.
 * ⚠️ CUIDADO: é memória estruturada, não machine learning treinando sozinho.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
// RAG + MCP + agentes da R.U.A. (sem custo, sem chave externa)
// RAG: busca por termos sobre a memória do projeto (erros aprendidos,
// segurança, relatório) + relatos de bug. Agentes usam esse contexto.
// MCP: endpoint JSON-RPC com tools/list e tools/call.
import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { buscarMundoRag } from "./mundo";

const DOCS = ["ERROS-APRENDIDOS.md", "SEGURANCA.md", "RELATORIO.md", "README-DEPLOY.md"];
let indice: { doc: string; trecho: string }[] | null = null;

function construirIndice() {
  indice = [];
  for (const doc of DOCS) {
    const caminho = join(process.cwd(), doc);
    if (!existsSync(caminho)) continue;
    const texto = readFileSync(caminho, "utf8");
    for (const bloco of texto.split(/\n(?=#{1,3} )|\n\n+/)) {
      const trecho = bloco.trim();
      if (trecho.length > 40) indice.push({ doc, trecho: trecho.slice(0, 600) });
    }
  }
  return indice;
}

export function buscarRag(pergunta: string, limite = 5) {
  const base = indice ?? construirIndice();
  const termos = pergunta.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\W+/).filter((t) => t.length > 3);
  // RAG v3: TF-IDF leve + bônus de frase exata (estatística real, sem chave externa)
  const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const frase = norm(pergunta).trim();
  const df = new Map(termos.map((t) => [t, base.filter((i) => norm(i.trecho).includes(t)).length]));
  return base
    .map((item) => {
      const alvo = norm(item.trecho);
      const score = termos.reduce((s, t) => {
        const tf = alvo.split(t).length - 1;
        const idf = Math.log(1 + base.length / (1 + (df.get(t) ?? 0)));
        return s + tf * idf;
      }, frase.length > 8 && alvo.includes(frase) ? 3 : 0);
      return { ...item, score: Math.round(score * 100) / 100 };
    })
    .filter((i) => i.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(20, Math.max(1, limite)));
}

export const AGENTES = [
  { id: "briefing", nome: "Agente Briefing", funcao: "Resume o que está acontecendo, do crítico ao leve, com fonte e hora." },
  { id: "triagem-bugs", nome: "Agente Triagem de Bugs", funcao: "Lê relatos, cruza com erros aprendidos (RAG) e sugere a correção sem repetir erro antigo." },
  { id: "moderacao", nome: "Agente Moderação", funcao: "Sinaliza conteúdo forte/inapropriado pra revisão humana do admin." },
  { id: "memoria", nome: "Agente Memória", funcao: "Registra cada erro corrigido no self-healing pra nunca repetir." },
  { id: "mundo", nome: "Agente Mundo", funcao: "Atualiza sozinho a cada 5 min desastres, guerras, fome, vulnerabilidades e crises de fontes públicas reais (GDACS/USGS/NOAA, GDELT, notícias com fonte original, Banco Mundial) e entrega pro feed, globo e JARVIS. RAG próprio com citação em /api/mundo/rag; serviço/API em /api/mundo/saas." },
];

export const MCP_TOOLS = [
  { name: "rag_buscar", description: "Busca na memória do projeto (erros aprendidos, segurança, relatório)", inputSchema: { type: "object", properties: { pergunta: { type: "string" } }, required: ["pergunta"] } },
  { name: "agentes_listar", description: "Lista os agentes da R.U.A.", inputSchema: { type: "object", properties: {} } },
  { name: "mundo_buscar", description: "Busca nos acontecimentos mundiais atuais do Agente Mundo (desastres, guerras, fome, vulnerabilidades) com fonte e hora", inputSchema: { type: "object", properties: { pergunta: { type: "string" } }, required: ["pergunta"] } },
  { name: "erros_aprendidos", description: "Lista erros que o sistema já aprendeu a não repetir", inputSchema: { type: "object", properties: {} } },
];

export function mcpCall(nome: string, args: any) {
  if (nome === "rag_buscar") return buscarRag(String(args?.pergunta ?? ""));
  if (nome === "agentes_listar") return AGENTES;
  if (nome === "mundo_buscar") return buscarMundoRag(String(args?.pergunta ?? ""));
  if (nome === "erros_aprendidos") return buscarRag("erro tela preta globo build limite", 10);
  throw new Error("Ferramenta desconhecida");
}
