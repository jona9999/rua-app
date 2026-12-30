/**
 * EXPLICAÇÃO DIDÁTICA — client/src/lib/selfHealing.ts
 * O que é: Auto-recuperação: registra erro, recarrega uma vez se tela ficar vazia, globo cai pra Eco se travar.
 * ⚠️ CUIDADO: não é IA aprendendo sozinha; é regra + memória de erros.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
// Self-healing + aprendizado com erros (regra aprendida, sem fingir ML treinado):
// registra cada erro, conta repetições e aplica a correção conhecida automaticamente.
type Registro = { msg: string; vezes: number; ultima: string };
const CHAVE = "rua-erros-aprendidos-v1";

function ler(): Registro[] { try { return JSON.parse(localStorage.getItem(CHAVE) ?? "[]"); } catch { return []; } }

export function aprenderErro(msg: string) {
  const lista = ler();
  const achado = lista.find((r) => r.msg === msg.slice(0, 160));
  if (achado) { achado.vezes += 1; achado.ultima = new Date().toISOString(); }
  else lista.push({ msg: msg.slice(0, 160), vezes: 1, ultima: new Date().toISOString() });
  localStorage.setItem(CHAVE, JSON.stringify(lista.slice(-50)));
  return achado?.vezes ?? 1;
}

export function instalarSelfHealing() {
  window.addEventListener("error", (e) => {
    const vezes = aprenderErro(String(e.message ?? e.error ?? "erro"));
    // Correção aprendida: tela apagada por erro de render → recarrega 1 vez por sessão.
    if (!sessionStorage.getItem("rua-recuperou") && vezes >= 1) {
      sessionStorage.setItem("rua-recuperou", "1");
      setTimeout(() => { if (!document.getElementById("root")?.innerHTML) location.reload(); }, 1500);
    }
  });
  window.addEventListener("unhandledrejection", (e) => aprenderErro(String(e.reason?.message ?? e.reason ?? "promise")));
  // Watchdog: se o globo não desenhar em 12s, baixa os gráficos sozinho e avisa.
  setTimeout(() => {
    const canvas = document.querySelector(".planet-stage canvas") as HTMLCanvasElement | null;
    if (location.pathname === "/" && canvas && canvas.width === 0) {
      localStorage.setItem("rua-graficos-v1", "eco");
      aprenderErro("globo-sem-desenho → gráficos eco");
    }
  }, 12000);
}
