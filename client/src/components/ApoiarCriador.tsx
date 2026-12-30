/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/ApoiarCriador.tsx
 * O que é: Pix de apoio voluntário ao criador com copiar em um toque.
 * ⚠️ CUIDADO: chave confirmada pelo Jon; app continua gratuito.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState } from "react";
import { Check, Copy, Heart } from "lucide-react";

const CHAVE_PIX = "5f14d094-a959-43e0-ac3c-eb161b02611d";

/** Apoio voluntário ao criador via Pix (chave aleatória, copiar e colar no banco). */
export default function ApoiarCriador() {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(CHAVE_PIX);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = CHAVE_PIX;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  }
  return (
    <section className="apoiar" aria-labelledby="apoiar-titulo">
      <h2 id="apoiar-titulo"><Heart aria-hidden /> Apoiar o criador</h2>
      <p>
        A R.U.A. é feita de forma independente por{" "}
        <a href="https://www.instagram.com/jonqls/" target="_blank" rel="noreferrer">@jonqls</a> e{" "}
        <a href="https://www.instagram.com/r.u.a.a.i/" target="_blank" rel="noreferrer">@r.u.a.a.i</a>.
        Se o projeto te ajuda, qualquer valor via Pix mantém o servidor no ar. Apoio totalmente voluntário —
        o app continua gratuito pra todo mundo.
      </p>
      <div className="apoiar-linha">
        <code aria-label="Chave Pix">{CHAVE_PIX}</code>
        <button onClick={copiar} aria-live="polite">
          {copiado ? <><Check aria-hidden /> Copiado!</> : <><Copy aria-hidden /> Copiar chave Pix</>}
        </button>
      </div>
      <small>Chave Pix aleatória — cole no app do seu banco em “Pix copia e cola / chave”. Confira o nome do recebedor antes de confirmar.</small>
    </section>
  );
}
