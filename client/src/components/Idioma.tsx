/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/Idioma.tsx
 * O que é: Seletor de idioma via tradução automática.
 * ⚠️ CUIDADO: é tradução de máquina, não tradução nativa.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect } from "react";
const IDIOMAS = [["pt","Português"],["en","English"],["es","Español"],["fr","Français"],["de","Deutsch"],["it","Italiano"],["ru","Русский"],["zh-CN","中文"],["ja","日本語"],["ko","한국어"],["ar","العربية"],["hi","हिन्दी"],["nl","Nederlands"],["pl","Polski"],["tr","Türkçe"],["sv","Svenska"],["id","Indonesia"],["vi","Tiếng Việt"],["th","ไทย"],["uk","Українська"]];
export default function Idioma() {
  useEffect(() => {
    if (localStorage.getItem("rua-tema") === "claro") document.body.classList.add("tema-claro");
    const salvo = localStorage.getItem("rua-idioma");
    if (salvo && salvo !== "pt") aplicar(salvo);
  }, []);
  function aplicar(codigo: string) {
    localStorage.setItem("rua-idioma", codigo);
    document.cookie = `googtrans=/pt/${codigo}; path=/`;
    if (!(window as any).google?.translate) {
      const s = document.createElement("script");
      s.src = "https://translate.google.com/translate_a/element.js?cb=ruaTraduzir";
      (window as any).ruaTraduzir = () => new (window as any).google.translate.TranslateElement({ pageLanguage: "pt", autoDisplay: false }, "rua-tradutor");
      document.body.appendChild(s);
    }
    setTimeout(() => location.reload(), 400);
  }
  return (
    <>
    <button className="tema-botao" onClick={() => { const claro = document.body.classList.toggle("tema-claro"); document.documentElement.classList.toggle("tema-claro", claro); localStorage.setItem("rua-tema", claro ? "claro" : "noturno"); }}>Tema</button>
    <label className="idioma-seletor">Idioma
      <select defaultValue={localStorage.getItem("rua-idioma") ?? "pt"} onChange={(e) => aplicar(e.target.value)}>
        {IDIOMAS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
      </select>
      <span id="rua-tradutor" style={{ display: "none" }} />
    </label>
    </>
  );
}
