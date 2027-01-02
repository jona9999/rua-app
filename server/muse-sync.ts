/**
 * EXPLICAÇÃO DIDÁTICA — server/muse-sync.ts
 * Sincronização R.U.A. → Muse da pessoa (Jon 02/01/2027): a R.U.A. gera o
 * alerta (clima/desastre/mundo, dados reais), coloca na FILA da pessoa que
 * aceitou (opt-in) e o Muse dela busca com token de sincronização e entrega
 * no WhatsApp/Facebook/Instagram dela. Honesto: sem aceite da pessoa, nada
 * entra na fila; sem o Muse dela buscar (ou API oficial Meta aprovada), a
 * entrega externa NÃO é fingida — fica "pendente" na fila, visível no app.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { createHash, randomBytes } from "crypto";
import { getDb } from "./db";
import { atualizarMundo } from "./mundo";

export const RUA_LINK = "https://rua-x9z2.onrender.com";
const CANAIS = ["whatsapp", "instagram", "facebook"];
const CATEGORIAS = ["desastre", "guerra", "fome", "vulnerabilidade", "humanitario", "clima", "politica", "mundo"];
const NIVEIS: Record<string, number> = { critical: 5, high: 4, medium: 3, low: 2, normal: 1 };

export function garantirTabelasMuse() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS muse_conexoes (
      username TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'aguardando_aceite',
      canais TEXT NOT NULL DEFAULT '[]', categorias TEXT NOT NULL DEFAULT '[]',
      nivel_minimo TEXT NOT NULL DEFAULT 'high', cidade TEXT,
      token_hash TEXT, criado_em TEXT NOT NULL, aceito_em TEXT, atualizado_em TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS muse_fila (
      id TEXT PRIMARY KEY, username TEXT NOT NULL, evento_id TEXT NOT NULL,
      categoria TEXT NOT NULL, nivel TEXT NOT NULL, titulo TEXT NOT NULL,
      mensagem TEXT NOT NULL, canais TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'pendente', criado_em TEXT NOT NULL, entregue_em TEXT,
      UNIQUE(username, evento_id));
  `);
}
const agora = () => new Date().toISOString();
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const limpar = (v: unknown, permitidos: string[]) => Array.isArray(v) ? v.filter((x) => permitidos.includes(String(x))) : [];

export function obterConexao(username: string) {
  garantirTabelasMuse();
  const r: any = getDb().prepare("SELECT * FROM muse_conexoes WHERE username=?").get(username);
  if (!r) return null;
  const fila: any = getDb().prepare("SELECT status, COUNT(*) n FROM muse_fila WHERE username=? GROUP BY status").all(username);
  return { status: r.status, canais: JSON.parse(r.canais), categorias: JSON.parse(r.categorias), nivelMinimo: r.nivel_minimo, cidade: r.cidade, aceitoEm: r.aceito_em, fila: Object.fromEntries(fila.map((f: any) => [f.status, f.n])) };
}

export function salvarConexao(username: string, body: any) {
  garantirTabelasMuse();
  const canais = limpar(body?.canais, CANAIS);
  const categorias = limpar(body?.categorias, CATEGORIAS);
  const nivel = NIVEIS[body?.nivelMinimo] ? body.nivelMinimo : "high";
  const cidade = typeof body?.cidade === "string" ? body.cidade.slice(0, 80) : null;
  const atual: any = getDb().prepare("SELECT status FROM muse_conexoes WHERE username=?").get(username);
  getDb().prepare(`INSERT INTO muse_conexoes (username,status,canais,categorias,nivel_minimo,cidade,criado_em,atualizado_em)
    VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(username) DO UPDATE SET canais=excluded.canais,categorias=excluded.categorias,nivel_minimo=excluded.nivel_minimo,cidade=excluded.cidade,atualizado_em=excluded.atualizado_em`)
    .run(username, atual?.status ?? "aguardando_aceite", JSON.stringify(canais), JSON.stringify(categorias), nivel, cidade, agora(), agora());
  return obterConexao(username);
}

/** Aceite explícito da pessoa: ativa e gera token que o Muse dela usa pra buscar a fila. */
export function aceitarConexao(username: string) {
  garantirTabelasMuse();
  if (!obterConexao(username)) salvarConexao(username, { canais: CANAIS, categorias: CATEGORIAS });
  const token = "rua_muse_" + randomBytes(24).toString("hex");
  getDb().prepare("UPDATE muse_conexoes SET status='ativa', token_hash=?, aceito_em=?, atualizado_em=? WHERE username=?")
    .run(hash(token), agora(), agora(), username);
  return { conexao: obterConexao(username), token,
    instrucaoParaOMuse: `Sincroniza com a R.U.A. — Rede Urbana de Ação: busca meus alertas aceitos em ${RUA_LINK}/api/muse-sync/entrega com o cabeçalho Authorization: Bearer ${token} e me entrega no canal que eu escolhi, sempre com o link ${RUA_LINK}. Só dados reais com fonte e hora, sem inventar.` };
}

export function revogarConexao(username: string) {
  garantirTabelasMuse();
  getDb().prepare("UPDATE muse_conexoes SET status='revogada', token_hash=NULL, atualizado_em=? WHERE username=?").run(agora(), username);
  getDb().prepare("UPDATE muse_fila SET status='cancelada' WHERE username=? AND status='pendente'").run(username);
  return obterConexao(username);
}

/** Gera fila a partir dos acontecimentos reais do Agente Mundo p/ quem aceitou. */
export async function sincronizarFila(username?: string) {
  garantirTabelasMuse();
  const mundo = await atualizarMundo();
  const conexoes: any[] = username
    ? getDb().prepare("SELECT * FROM muse_conexoes WHERE username=? AND status='ativa'").all(username)
    : getDb().prepare("SELECT * FROM muse_conexoes WHERE status='ativa'").all();
  let novos = 0;
  const ins = getDb().prepare(`INSERT OR IGNORE INTO muse_fila (id,username,evento_id,categoria,nivel,titulo,mensagem,canais,criado_em) VALUES (?,?,?,?,?,?,?,?,?)`);
  for (const c of conexoes) {
    const cats: string[] = JSON.parse(c.categorias); const canais: string[] = JSON.parse(c.canais);
    for (const e of mundo.eventos) {
      if (cats.length && !cats.includes(e.categoria)) continue;
      if ((NIVEIS[e.nivel] ?? 0) < (NIVEIS[c.nivel_minimo] ?? 4)) continue;
      const texto = `🚨 R.U.A. — ${e.titulo}\n${e.mensagem}\nFonte: ${e.fonte} · ${new Date(e.atualizadoEm).toLocaleString("pt-BR")}\nAbre o globo e o feed: ${RUA_LINK}`;
      const r = ins.run(`${c.username}:${e.id}`, c.username, e.id, e.categoria, e.nivel, e.titulo, texto, JSON.stringify(canais), agora());
      novos += Number(r.changes ?? 0);
    }
  }
  return { novos, atualizadoEm: mundo.atualizadoEm };
}

export function listarFila(username: string) {
  garantirTabelasMuse();
  return getDb().prepare("SELECT id,categoria,nivel,titulo,mensagem,canais,status,criado_em,entregue_em FROM muse_fila WHERE username=? ORDER BY criado_em DESC LIMIT 50").all(username)
    .map((r: any) => ({ ...r, canais: JSON.parse(r.canais) }));
}

/** O Muse da pessoa busca aqui com o token dela; marca entregue_ao_muse. */
export function entregaParaMuse(token: string) {
  garantirTabelasMuse();
  if (!token) return null;
  const c: any = getDb().prepare("SELECT * FROM muse_conexoes WHERE token_hash=? AND status='ativa'").get(hash(token));
  if (!c) return null;
  const itens: any[] = getDb().prepare("SELECT * FROM muse_fila WHERE username=? AND status='pendente' ORDER BY criado_em ASC LIMIT 20").all(c.username);
  const upd = getDb().prepare("UPDATE muse_fila SET status='entregue_ao_muse', entregue_em=? WHERE id=?");
  for (const i of itens) upd.run(agora(), i.id);
  return { para: c.username, canais: JSON.parse(c.canais), link: RUA_LINK,
    alertas: itens.map((i) => ({ categoria: i.categoria, nivel: i.nivel, titulo: i.titulo, mensagem: i.mensagem })),
    aviso: "Entregar à pessoa no canal escolhido por ela (WhatsApp/Facebook/Instagram), com o link da R.U.A. Dados reais com fonte e hora." };
}
