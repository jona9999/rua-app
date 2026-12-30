/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/RiscoGuerras.tsx
 * O que é: Zonas de risco de guerra e notícias públicas com fonte; não é alerta oficial nem dado sigiloso.
 * ⚠️ CUIDADO: sempre mostrar fonte; nunca prometer vazamento/previsão.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";
const ZONAS = [
  ["Ucrânia", "guerra ativa"], ["Gaza", "conflito ativo"], ["Sudão", "guerra civil"], ["Mianmar", "conflito interno"],
  ["Cuba", "tensão monitorada"], ["Estreito de Taiwan", "tensão monitorada"], ["Mar do Sul da China", "tensão monitorada"],
];
export default function RiscoGuerras() {
  const [noticias, setNoticias] = useState<any[]>([]);
  useEffect(() => {
    fetch("/api/feed", { credentials: "include" }).then((r) => r.json()).then((d) => {
      const itens = (d.items ?? d ?? []).filter((i: any) => /mundo em alerta|guerra|brics|cuba/i.test(`${i.title} ${i.sourceName}`));
      setNoticias(itens.slice(0, 30));
    }).catch(() => {});
  }, []);
  return (
    <main className="bug-aba">
      <h1>Risco de guerras</h1>
      <p>Monitoramento com dados e notícias públicas. Não é alerta oficial — é o sinal chegando antes, com a fonte do lado.</p>
      <section>
        <h2>Zonas monitoradas</h2>
        {ZONAS.map(([nome, estado]) => <p key={nome}><b>⚔ {nome}</b> · {estado}</p>)}
      </section>
      <section>
        <h2>O que está acontecendo</h2>
        {noticias.length === 0 && <p>Carregando notícias do mundo…</p>}
        {noticias.map((n: any) => (
          <article key={n.id} className="fd-card">
            <b>{n.title}</b>
            <p>{n.message}</p>
            <small>{n.sourceName}</small>
            {n.sourceUrl && <p><a href={n.sourceUrl} target="_blank" rel="noreferrer">Ler na fonte →</a></p>}
          </article>
        ))}
      </section>
      <a href="/">← Voltar pro globo</a>
    </main>
  );
}
