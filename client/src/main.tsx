import { createRoot } from "react-dom/client";
import App from "./App";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";
import "./index.css";
import { aplicarGraficos, lerModoGraficos } from "./lib/graficos";

aplicarGraficos(lerModoGraficos());
import("./lib/selfHealing").then((m) => m.instalarSelfHealing());

createRoot(document.getElementById("root")!).render(<App />);
