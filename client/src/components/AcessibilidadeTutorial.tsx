/**
 * EXPLICAÇÃO DIDÁTICA — Acessibilidade + Tutorial da R.U.A.
 * Surdo: tudo em texto/legenda visual + vibração. Mudo: nada depende de voz.
 * Cego: leitor de tela (ARIA), alto contraste, fonte grande, narração opcional.
 * ✅ PODE ALTERAR textos do tutorial. ⚠️ Não prometer Libras sem intérprete.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useRef, useState } from "react";

export type A11y = { fonteGrande: boolean; altoContraste: boolean; reduzirMovimento: boolean; alertasVisuais: boolean; legendas: boolean; narracao: boolean; textoSimples: boolean };
const PADRAO: A11y = { fonteGrande: false, altoContraste: false, reduzirMovimento: false, alertasVisuais: true, legendas: true, narracao: false, textoSimples: false };
export function lerA11y(): A11y { try { return { ...PADRAO, ...JSON.parse(localStorage.getItem("rua-acessibilidade-v1") ?? "{}") }; } catch { return PADRAO; } }
export function aplicarA11y(a: A11y) {
  const h = document.documentElement;
  h.classList.toggle("a11y-fonte-grande", a.fonteGrande);
  h.classList.toggle("a11y-alto-contraste", a.altoContraste);
  h.classList.toggle("a11y-reduzir-movimento", a.reduzirMovimento);
  h.classList.toggle("a11y-legendas", a.legendas);
  h.classList.toggle("a11y-texto-simples", a.textoSimples);
}
export function falar(texto: string) {
  if (!lerA11y().narracao || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto); u.lang = "pt-BR"; u.rate = 0.95;
  const voz = speechSynthesis.getVoices().find((v) => v.lang.startsWith("pt"));
  if (voz) u.voice = voz;
  speechSynthesis.speak(u);
}
export function alertarVisual(texto: string) {
  const a = lerA11y();
  if (a.alertasVisuais && navigator.vibrate) navigator.vibrate([200, 100, 200]);
  falar(texto);
}

const OPCOES: Array<[keyof A11y, string, string]> = [
  ["fonteGrande", "🔠 Fonte grande", "Letras maiores em todo o app"],
  ["altoContraste", "◐ Alto contraste", "Fundo escuro, texto branco e bordas fortes"],
  ["reduzirMovimento", "⏸️ Reduzir movimento", "Menos animação na tela"],
  ["alertasVisuais", "🔔 Alertas visuais + vibração", "Alerta aparece escrito e o celular vibra (ajuda quem não ouve)"],
  ["legendas", "💬 Legendas e texto em tudo", "Nada só por som ou voz: tudo também escrito"],
  ["narracao", "🔊 Narração por voz", "A R.U.A. lê o tutorial e os alertas em voz alta"],
  ["textoSimples", "📖 Texto simples", "Frases curtas e diretas"],
];

export function AcessibilidadeConfig() {
  const [a, setA] = useState<A11y>(lerA11y);
  const mudar = (k: keyof A11y) => { const novo = { ...a, [k]: !a[k] }; setA(novo); localStorage.setItem("rua-acessibilidade-v1", JSON.stringify(novo)); aplicarA11y(novo); if (k === "narracao" && novo.narracao) setTimeout(() => falar("Narração ligada. A R.U.A. vai ler o tutorial e os alertas."), 50); };
  return (
    <section aria-labelledby="a11y-titulo" className="a11y-config">
      <h2 id="a11y-titulo">♿ Acessibilidade</h2>
      <p>Pra quem é surdo, mudo, cego ou tem baixa visão — e pra qualquer pessoa. Tudo fica salvo neste aparelho. Você não precisa falar nem ouvir pra usar a R.U.A.: tudo tem botão e texto.</p>
      {OPCOES.map(([k, rotulo, ajuda]) => (
        <label key={k} className="a11y-opcao">
          <span><b>{rotulo}</b><small>{ajuda}</small></span>
          <input type="checkbox" checked={a[k]} onChange={() => mudar(k)} aria-label={rotulo} />
        </label>
      ))}
      <p className="a11y-nota">Sobre Libras: ainda não temos intérprete de Libras no app, então não vamos fingir que temos. Por enquanto tudo é texto, legenda visual, ícone claro e vibração. Libras de verdade está no plano.</p>
      <div className="a11y-acoes">
        <button onClick={() => window.dispatchEvent(new CustomEvent("openTutorial"))}>▶ Ver o tutorial de novo</button>
        <button onClick={() => { falar("Teste de narração da R.U.A."); alertarVisual("Teste de alerta visual e vibração"); }}>Testar voz e vibração</button>
      </div>
    </section>
  );
}

const PASSOS = [
  { icone: "🌍", titulo: "Bem-vindo à R.U.A.", texto: "Rede Urbana de Ação. Aqui você vê o planeta, a sua cidade e ajuda a melhorar onde mora. É grátis." },
  { icone: "🛰️", titulo: "O globo", texto: "Arraste pra girar. Aperte com dois dedos pra aproximar. Toque num lugar pra ver temperatura exata e o que está acontecendo ali." },
  { icone: "🏷️", titulo: "Marcações do globo", texto: "Nos botões MARCAÇÕES você liga e desliga: temperatura, desastres, risco de guerra, locais, feed, clima e política. Todas ou nenhuma, você escolhe." },
  { icone: "🌱", titulo: "Agro", texto: "Na tela principal tem o botão verde AGRO. Ele diz a época certa de plantar cada cultura na sua cidade." },
  { icone: "📌", titulo: "Denunciar problema", texto: "Buraco, falta de luz, esgoto: toque em Nova denúncia ou na aba Denúncias. Escolha o assunto e a R.U.A. indica o órgão certo da cidade." },
  { icone: "📰", titulo: "Feed e comunidades", texto: "No Feed você vê alertas e postagens. Nas Comunidades você entra no grupo do seu bairro ou assunto e conversa." },
  { icone: "♿", titulo: "Acessibilidade", texto: "Em Configurações tem fonte grande, alto contraste, narração por voz, alertas visuais com vibração e legendas. Nada depende só de ouvir ou falar." },
  { icone: "✅", titulo: "Pronto!", texto: "Você já sabe o principal. Pra rever este tutorial, toque em Tutorial na tela principal. Bom uso!" },
];

export default function TutorialEAcessibilidade() {
  const [aberto, setAberto] = useState(false);
  const [passo, setPasso] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { aplicarA11y(lerA11y()); }, []);
  useEffect(() => {
    const abrir = () => { setPasso(0); setAberto(true); };
    window.addEventListener("openTutorial", abrir);
    if (!localStorage.getItem("rua-tutorial-v1") && location.pathname === "/") { const t = setTimeout(abrir, 900); return () => { clearTimeout(t); window.removeEventListener("openTutorial", abrir); }; }
    return () => window.removeEventListener("openTutorial", abrir);
  }, []);
  useEffect(() => { if (aberto) { ref.current?.focus(); falar(`${PASSOS[passo].titulo}. ${PASSOS[passo].texto}`); } }, [aberto, passo]);
  if (!aberto) return <div aria-live="polite" className="sr-only" />;
  const fechar = () => { localStorage.setItem("rua-tutorial-v1", "visto"); setAberto(false); speechSynthesis?.cancel(); };
  const p = PASSOS[passo];
  return (
    <div className="tutorial-fundo" role="presentation" onClick={fechar}>
      <div className="tutorial-cartao" role="dialog" aria-modal="true" aria-labelledby="tutorial-titulo" aria-describedby="tutorial-texto" tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") fechar(); if (e.key === "ArrowRight" && passo < PASSOS.length - 1) setPasso(passo + 1); if (e.key === "ArrowLeft" && passo > 0) setPasso(passo - 1); }}>
        <div className="tutorial-topo"><span>TUTORIAL R.U.A. · {passo + 1} de {PASSOS.length}</span><button onClick={fechar} aria-label="Fechar tutorial">✕ Pular</button></div>
        <div className="tutorial-icone" aria-hidden="true">{p.icone}</div>
        <h2 id="tutorial-titulo">{p.titulo}</h2>
        <p id="tutorial-texto">{p.texto}</p>
        <div className="tutorial-pontos" aria-hidden="true">{PASSOS.map((_, i) => <i key={i} className={i === passo ? "ativo" : ""} />)}</div>
        <div className="tutorial-botoes">
          <button disabled={passo === 0} onClick={() => setPasso(passo - 1)}>← Voltar</button>
          <button onClick={() => falar(`${p.titulo}. ${p.texto}`)} aria-label="Ouvir este passo">🔊 Ouvir</button>
          {passo < PASSOS.length - 1 ? <button className="tutorial-principal" onClick={() => setPasso(passo + 1)}>Próximo →</button> : <button className="tutorial-principal" onClick={fechar}>Começar ✓</button>}
        </div>
      </div>
    </div>
  );
}
