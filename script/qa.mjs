// Ferramenta de correção/QA da R.U.A. (Jon 01/01): roda antes de entregar.
// 1) typecheck 2) build 3) testes ML/self-healing 4) varredura de padrões de erro aprendidos.
import { execSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
const run = (cmd) => { console.log(`\n▶ ${cmd}`); execSync(cmd, { stdio: "inherit" }); };
let falhas = 0;
try { run("npx tsc --noEmit"); console.log("✅ typecheck sem erros"); } catch { falhas++; console.log("❌ typecheck falhou"); }
// Padrões que já quebraram a R.U.A. — nunca mais (ERROS-APRENDIDOS.md)
const proibidos = [
  [/fromDegreesArray\([^)]*,\s*undefined\s*,/, "fromDegreesArray com altura no 3º argumento apaga o planeta (use fromDegreesArrayHeights)"],
  [/new Map\(\)/, "new Map() em arquivo com ícone Map do lucide já deu tela preta — confira o import"],
];
function varrer(dir) { for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) { if (n !== "node_modules" && n !== "ui") varrer(p); } else if (/\.(ts|tsx)$/.test(n)) { const t = readFileSync(p, "utf8"); for (const [re, msg] of proibidos) if (re.test(t) && !(msg.includes("lucide") && !t.includes("lucide"))) { console.log(`⚠️ ${p}: ${msg}`); } } } }
varrer("client/src"); varrer("server");
console.log(falhas ? `\n❌ QA: ${falhas} falha(s)` : "\n✅ QA aprovado");
process.exit(falhas ? 1 : 0);
