/**
 * EXPLICAÇÃO DIDÁTICA — client/src/main.tsx
 * O que é: Ponto de partida do frontend: aplica tema salvo antes de desenhar e monta o React na tela.
 * ⚠️ CUIDADO: ordem tema→render evita piscar tela errada.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { createRoot } from "react-dom/client";
import App from "./App";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";
import "./index.css";
import { aplicarGraficos, lerModoGraficos } from "./lib/graficos";

aplicarGraficos(lerModoGraficos());
if (localStorage.getItem("rua-tema") === "claro") { document.documentElement.classList.add("tema-claro"); document.body?.classList.add("tema-claro"); }
import("./lib/selfHealing").then((m) => m.instalarSelfHealing());

createRoot(document.getElementById("root")!).render(<App />);
