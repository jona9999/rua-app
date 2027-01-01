/**
 * EXPLICAÇÃO DIDÁTICA — server/turso.ts
 * O que é: Backup/restauração do banco no Turso gratuito pra conta não sumir no deploy.
 * ⛔ NÃO MEXER: token só em variável do Render.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import fs from "fs";
import path from "path";
const URL_T = process.env.TURSO_DATABASE_URL || "";
const TOKEN = process.env.TURSO_AUTH_TOKEN || "";
const DB_PATH = path.join(process.cwd(), "rua_cidade.db");
function host() { return URL_T.replace(/^libsql:\/\//, "https://"); }
async function pipeline(requests: any[]) {
  const r = await fetch(host() + "/v2/pipeline", { method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ requests }), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("turso " + r.status);
  return r.json();
}
const exec = (sql: string, args: any[] = []) => ({ type: "execute", stmt: { sql, args: args.map((v) => typeof v === "number" ? { type: "integer", value: String(v) } : { type: "text", value: String(v) }) } });
export async function restaurarDoTurso() {
  if (!URL_T || !TOKEN) return;
  try {
    await pipeline([exec("CREATE TABLE IF NOT EXISTS _rua_backup (parte INTEGER PRIMARY KEY, dados TEXT NOT NULL)")]);
    const res: any = await pipeline([exec("SELECT dados FROM _rua_backup ORDER BY parte")]);
    const rows = res.results?.[0]?.response?.result?.rows || [];
    if (!rows.length) { console.log("[turso] sem backup ainda"); return; }
    const b64 = rows.map((r: any) => r[0].value).join("");
    fs.writeFileSync(DB_PATH, Buffer.from(b64, "base64"));
    console.log("[turso] banco restaurado do backup persistente");
  } catch (e) { console.error("[turso] falha ao restaurar", e); }
}
let salvando = false;
export async function salvarNoTurso(serialize: () => Buffer) {
  if (!URL_T || !TOKEN || salvando) return;
  salvando = true;
  try {
    const b64 = serialize().toString("base64");
    const partes: string[] = [];
    for (let i = 0; i < b64.length; i += 200000) partes.push(b64.slice(i, i + 200000));
    const reqs: any[] = [exec("CREATE TABLE IF NOT EXISTS _rua_backup (parte INTEGER PRIMARY KEY, dados TEXT NOT NULL)"), exec("DELETE FROM _rua_backup")];
    partes.forEach((p, i) => reqs.push(exec("INSERT INTO _rua_backup (parte, dados) VALUES (?, ?)", [i, p])));
    await pipeline(reqs);
  } catch (e) { console.error("[turso] falha ao salvar", e); }
  salvando = false;
}
