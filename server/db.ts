import Database from "better-sqlite3";
import path from "path";
import { log } from "./index";
import { salvarNoTurso } from "./turso";

const DB_PATH = path.join(process.cwd(), "rua_cidade.db");

let db: Database.Database;

function initDb(): Database.Database {
  const instance = new Database(DB_PATH);

  instance.exec(`
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      author TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      lat REAL,
      lng REAL,
      price TEXT,
      category TEXT,
      gravity TEXT DEFAULT 'normal',
      neighborhood TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS usuarios (
      nome TEXT PRIMARY KEY,
      pontos INTEGER DEFAULT 0,
      post_count INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      social_provider TEXT,
      points INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS grupos (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      descricao TEXT,
      emoji TEXT,
      cor TEXT,
      membros INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS conversas (id TEXT PRIMARY KEY, tipo TEXT NOT NULL, nome TEXT NOT NULL, criado_por TEXT NOT NULL, created_at DATETIME DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS conversa_membros (conversa_id TEXT NOT NULL, username TEXT NOT NULL, PRIMARY KEY (conversa_id, username));
    CREATE TABLE IF NOT EXISTS mensagens (id TEXT PRIMARY KEY, conversa_id TEXT NOT NULL, autor TEXT NOT NULL, texto TEXT NOT NULL, created_at DATETIME DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS bug_reports (id TEXT PRIMARY KEY, autor TEXT NOT NULL, descricao TEXT NOT NULL, pagina TEXT, created_at DATETIME DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS social_posts (
      id TEXT PRIMARY KEY,
      autor TEXT NOT NULL,
      grupo_id TEXT,
      conteudo TEXT NOT NULL,
      imagem_url TEXT,
      likes INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS social_comentarios (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      autor TEXT NOT NULL,
      texto TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bot_alerts (
      id TEXT PRIMARY KEY,
      bot_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      source_type TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_url TEXT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'normal',
      confidence INTEGER NOT NULL DEFAULT 0,
      lat REAL,
      lng REAL,
      neighborhood TEXT,
      fingerprint TEXT NOT NULL UNIQUE,
      observed_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT (datetime('now')),
      expires_at DATETIME
    );

    CREATE INDEX IF NOT EXISTS idx_bot_alerts_created_at ON bot_alerts(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_bot_alerts_kind ON bot_alerts(kind);
  `);

  // Migrações aditivas (perfil, sessões, publicações, moderação)
  const colunasUsers = (instance.prepare("PRAGMA table_info(users)").all() as any[]).map((c) => c.name);
  for (const [nome, tipo] of [
    ["handle", "TEXT"], ["bio", "TEXT"], ["cidade", "TEXT"], ["bairro", "TEXT"],
    ["papel", "TEXT DEFAULT 'morador'"], ["avatar_url", "TEXT"], ["capa_url", "TEXT"],
    ["validada", "INTEGER DEFAULT 0"], ["strikes", "INTEGER DEFAULT 0"], ["restrito_ate", "TEXT"], ["suspenso", "INTEGER DEFAULT 0"],
  ] as const) {
    if (!colunasUsers.includes(nome)) instance.exec(`ALTER TABLE users ADD COLUMN ${nome} ${tipo}`);
  }
  instance.exec(`
    CREATE TABLE IF NOT EXISTS sessoes (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expira_em TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS publicacoes (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, texto TEXT NOT NULL,
      categoria TEXT DEFAULT 'comunidade', local TEXT, lat REAL, lng REAL,
      midia_url TEXT, midia_tipo TEXT, alt_text TEXT,
      sensivel INTEGER DEFAULT 0, status TEXT DEFAULT 'aprovado', motivo TEXT,
      likes INTEGER DEFAULT 0, created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS denuncias_conteudo (
      id TEXT PRIMARY KEY, publicacao_id TEXT NOT NULL, denunciante_id TEXT NOT NULL,
      motivo TEXT, created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS moderacao_log (
      id TEXT PRIMARY KEY, publicacao_id TEXT, ator TEXT, acao TEXT, detalhe TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
  `);

  const colunasPub = (instance.prepare("PRAGMA table_info(publicacoes)").all() as any[]).map((c) => c.name);
  if (colunasPub.length && !colunasPub.includes("validada")) instance.exec("ALTER TABLE publicacoes ADD COLUMN validada INTEGER DEFAULT 0");
  setInterval(() => { try { salvarNoTurso(() => instance.serialize()); } catch {} }, 20000); (globalThis as any).__ruaSalvar = () => { try { salvarNoTurso(() => instance.serialize()); } catch {} };
  setTimeout(() => { try { salvarNoTurso(() => instance.serialize()); } catch {} }, 15000);
  log("🚀 RUA Sistema: Online e Protegido. (Self-Healing DB ativo)", "db");
  setInterval(() => { try { salvarNoTurso(() => instance.serialize()); } catch {} }, 20000); (globalThis as any).__ruaSalvar = () => { try { salvarNoTurso(() => instance.serialize()); } catch {} };
  setTimeout(() => { try { salvarNoTurso(() => instance.serialize()); } catch {} }, 15000);
  return instance;
}

export function getDb(): Database.Database {
  if (!db) {
    db = initDb();
    return db;
  }

  try {
    db.prepare("SELECT 1").get();
    return db;
  } catch {
    log("⚠️  Banco detectou falha — recriando conexão (self-healing)...", "db");
    db = initDb();
    return db;
  }
}
