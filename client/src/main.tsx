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
