/**
 * EXPLICAÇÃO DIDÁTICA — server/db.ts
 * O que é: Banco SQLite: cria tabelas e agenda backup persistente.
 * ⛔ NÃO MEXER sem backup: conta de usuário mora aqui.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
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
    ["validada", "INTEGER DEFAULT 0"], ["strikes", "INTEGER DEFAULT 0"], ["restrito_ate", "TEXT"], ["suspenso", "INTEGER DEFAULT 0"], ["ultimo_acesso", "TEXT"],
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

  // 01/01: ALTER nao resolve tabela antiga com colunas NOT NULL diferentes
  // nem created_at ausente (default nao-constante proibido em ADD COLUMN).
  // Rebuild canonico preservando colunas comuns/aliases quando schema diverge.
  instance.exec(`
    CREATE TABLE IF NOT EXISTS comunidades (
      id TEXT PRIMARY KEY, nome TEXT NOT NULL, descricao TEXT, cidade TEXT,
      dono_id TEXT NOT NULL, oficial INTEGER DEFAULT 0, capa TEXT, tags TEXT,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS comunidade_membros (
      comunidade_id TEXT NOT NULL, user_id TEXT NOT NULL,
      papel TEXT DEFAULT 'membro', created_at DATETIME DEFAULT (datetime('now')),
      PRIMARY KEY (comunidade_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS orgaos_cidade (
      cidade TEXT NOT NULL, uf TEXT, orgao TEXT NOT NULL, email TEXT, site TEXT, fonte TEXT,
      PRIMARY KEY (cidade, orgao)
    );
    CREATE TABLE IF NOT EXISTS encaminhamentos (
      id TEXT PRIMARY KEY, publicacao_id TEXT NOT NULL, user_id TEXT NOT NULL,
      orgao TEXT NOT NULL, cidade TEXT, created_at DATETIME DEFAULT (datetime('now')),
      UNIQUE(publicacao_id, user_id, orgao)
    );
    CREATE TABLE IF NOT EXISTS saude_faltas (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, hospital TEXT NOT NULL, cidade TEXT NOT NULL,
      tipo TEXT NOT NULL, item TEXT NOT NULL, descricao TEXT, gravidade TEXT DEFAULT 'media',
      status TEXT DEFAULT 'aberta', created_at DATETIME DEFAULT (datetime('now')),
      resolvida_at DATETIME
    );
    CREATE TABLE IF NOT EXISTS seguidores (
      seguidor_id TEXT NOT NULL, seguido_id TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now')), PRIMARY KEY (seguidor_id, seguido_id)
    );
    CREATE TABLE IF NOT EXISTS notificacoes (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, tipo TEXT NOT NULL, texto TEXT NOT NULL,
      link TEXT, lida INTEGER DEFAULT 0, created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS salvos (
      user_id TEXT NOT NULL, publicacao_id TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now')), PRIMARY KEY (user_id, publicacao_id)
    );
    CREATE TABLE IF NOT EXISTS bloqueios (
      user_id TEXT NOT NULL, bloqueado_id TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now')), PRIMARY KEY (user_id, bloqueado_id)
    );
    CREATE TABLE IF NOT EXISTS stories (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, texto TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS chat_leituras (
      conversa_id TEXT NOT NULL, username TEXT NOT NULL, lido_ate DATETIME,
      PRIMARY KEY (conversa_id, username)
    );
  `);
  const primeiroUser = "(SELECT id FROM users ORDER BY CASE WHEN lower(username)='jonqls' THEN 0 ELSE 1 END LIMIT 1)";
  type ColCfg = { aliases?: string[]; padrao?: string };
  const canonicas: Record<string, { ddl: string; cols: Record<string, ColCfg> }> = {
    publicacoes: {
      ddl: `id TEXT PRIMARY KEY, user_id TEXT NOT NULL, texto TEXT NOT NULL, categoria TEXT DEFAULT 'comunidade', local TEXT, lat REAL, lng REAL, midia_url TEXT, midia_tipo TEXT, alt_text TEXT, sensivel INTEGER DEFAULT 0, status TEXT DEFAULT 'aprovado', motivo TEXT, likes INTEGER DEFAULT 0, validada INTEGER DEFAULT 0, comunidade_id TEXT, created_at DATETIME DEFAULT (datetime('now'))`,
      cols: { user_id: { aliases: ["autor_id","author_id"], padrao: primeiroUser }, texto: { aliases: ["conteudo","content","descricao"], padrao: "''" }, categoria: { padrao: "'comunidade'" }, status: { padrao: "'aprovado'" }, sensivel: { padrao: "0" }, likes: { padrao: "0" }, validada: { padrao: "0" } },
    },
    comunidades: {
      ddl: `id TEXT PRIMARY KEY, nome TEXT NOT NULL, descricao TEXT, cidade TEXT, dono_id TEXT NOT NULL, oficial INTEGER DEFAULT 0, capa TEXT, tags TEXT, created_at DATETIME DEFAULT (datetime('now'))`,
      cols: { nome: { aliases: ["titulo","name"], padrao: "'Comunidade'" }, descricao: { aliases: ["description"] }, cidade: { aliases: ["city"] }, dono_id: { aliases: ["dono","owner_id","criador_id"], padrao: primeiroUser }, oficial: { padrao: "0" } },
    },
    comunidade_membros: {
      ddl: `comunidade_id TEXT NOT NULL, user_id TEXT NOT NULL, papel TEXT DEFAULT 'membro', created_at DATETIME DEFAULT (datetime('now')), PRIMARY KEY (comunidade_id, user_id)`,
      cols: { comunidade_id: { aliases: ["comunidade"] }, user_id: { aliases: ["usuario_id","membro_id","membro"] }, papel: { padrao: "'membro'" } },
    },
    orgaos_cidade: {
      ddl: `cidade TEXT NOT NULL, uf TEXT, orgao TEXT NOT NULL, email TEXT, site TEXT, fonte TEXT, PRIMARY KEY (cidade, orgao)`,
      cols: { cidade: { aliases: ["city"], padrao: "'Souto Soares'" }, orgao: { aliases: ["nome","tipo"], padrao: "'secretaria'" } },
    },
    encaminhamentos: {
      ddl: `id TEXT PRIMARY KEY, publicacao_id TEXT NOT NULL, user_id TEXT NOT NULL, orgao TEXT NOT NULL, cidade TEXT, created_at DATETIME DEFAULT (datetime('now')), UNIQUE(publicacao_id, user_id, orgao)`,
      cols: { publicacao_id: { padrao: "''" }, user_id: { padrao: primeiroUser }, orgao: { aliases: ["destino"], padrao: "'secretaria'" } },
    },
  };
  for (const [tabela, cfg] of Object.entries(canonicas)) {
    try {
      const info = instance.prepare(`PRAGMA table_info(${tabela})`).all() as any[];
      if (!info.length) continue;
      const nomes = info.map((c) => c.name);
      const obrigatorias = cfg.ddl.split(",").map((x) => x.trim().split(/\s+/)[0]).filter((x) => /^[a-z_]+$/.test(x) && !["primary","unique"].includes(x));
      const extraNotNull = info.some((c) => !obrigatorias.includes(c.name) && c.notnull && c.dflt_value == null && !c.pk);
      if (!obrigatorias.some((c) => !nomes.includes(c)) && !extraNotNull) continue;
      console.error(`[db] rebuild ${tabela}: colunas antigas=${nomes.join(",")}`);
      const expr = (col: string) => {
        if (col === "created_at") return nomes.includes(col) ? "COALESCE(created_at, datetime('now'))" : "datetime('now')";
        const c = cfg.cols[col] ?? {};
        const fontes = [col, ...(c.aliases ?? [])].filter((x) => nomes.includes(x));
        const partes = [...fontes, ...(c.padrao ? [c.padrao] : [])];
        if (!partes.length) return "NULL";
        const e = partes.length === 1 ? partes[0] : `COALESCE(${partes.join(",")})`;
        return col === "id" || col.endsWith("_id") ? `CAST(${e} AS TEXT)` : e;
      };
      instance.exec("BEGIN");
      try {
        instance.exec(`DROP TABLE IF EXISTS ${tabela}_nova; CREATE TABLE ${tabela}_nova (${cfg.ddl});`);
        instance.exec(`INSERT OR IGNORE INTO ${tabela}_nova (${obrigatorias.join(",")}) SELECT ${obrigatorias.map(expr).join(",")} FROM ${tabela}`);
        instance.exec(`DROP TABLE ${tabela}; ALTER TABLE ${tabela}_nova RENAME TO ${tabela}; COMMIT`);
      } catch (e) { try { instance.exec("ROLLBACK"); } catch {} throw e; }
    } catch (e) { console.error(`[db] rebuild ${tabela} falhou`, e); }
  }
  try {
    const upd = instance.prepare("UPDATE comunidades SET capa=?, tags=? WHERE id=? AND (capa IS NULL OR capa='')");
    upd.run("/comunidades/souto-soares.webp", "Notícias,Avisos,Cidade", "oficial-souto-soares-alerta");
    upd.run("/comunidades/robotica.webp", "Educação,Tecnologia,Alunos", "oficial-robotica-nas-escolas");
    upd.run("/comunidades/clima-bahia.webp", "Clima,Previsão,Meio Ambiente", "oficial-clima-da-bahia");
  } catch {}
  try { instance.exec(`UPDATE comunidades SET dono_id=${primeiroUser} WHERE dono_id NOT IN (SELECT id FROM users) AND ${primeiroUser} IS NOT NULL`); instance.exec(`UPDATE publicacoes SET user_id=${primeiroUser} WHERE user_id NOT IN (SELECT id FROM users) AND ${primeiroUser} IS NOT NULL`); } catch {}
  // Comunidades oficiais iniciais (vazias, membros reais contados) — só se tabela vazia e jonqls existir
  try {
    const total = (instance.prepare("SELECT COUNT(*) AS t FROM comunidades").get() as any).t;
    const dono = instance.prepare("SELECT id FROM users WHERE lower(username)='jonqls'").get() as any;
    if (dono) {
      const ins = instance.prepare("INSERT OR IGNORE INTO comunidades (id, nome, descricao, cidade, dono_id, oficial, capa, tags) VALUES (?, ?, ?, ?, ?, 1, ?, ?)");
      const mem = instance.prepare("INSERT OR IGNORE INTO comunidade_membros (comunidade_id, user_id, papel) VALUES (?, ?, 'dono')");
      for (const [nome, desc, cid, capa, tags] of [
        ["Souto Soares Alerta", "Alertas e problemas da cidade, direto de quem mora aqui.", "Souto Soares", "/comunidades/souto-soares.webp", "Notícias,Avisos,Cidade"],
        ["Robótica nas Escolas", "Robótica, programação e tecnologia pra estudantes e professores.", null, "/comunidades/robotica.webp", "Educação,Tecnologia,Alunos"],
        ["Clima da Bahia", "Clima, calor, chuva e desastres naturais na Bahia.", "Bahia", "/comunidades/clima-bahia.webp", "Clima,Previsão,Meio Ambiente"],
        ["Saúde e Hospitais", "Faltas registradas pela comunidade: medicamento, equipamento e infraestrutura de cada hospital/UBS. Sem dado inventado — quem viu, registra.", "Souto Soares", null, "Saúde,Hospitais,Medicamentos"],
      ] as const) {
        const id = "oficial-" + nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
        ins.run(id, nome, desc, cid, dono.id, capa, tags); mem.run(id, dono.id);
      }
    }
  } catch {}
  try {
    const ins = instance.prepare("INSERT OR IGNORE INTO orgaos_cidade (cidade, uf, orgao, email, site, fonte) VALUES (?, 'BA', ?, ?, ?, ?)");
    ins.run("Souto Soares", "secretaria", "gabinete@soutosoares.ba.gov.br", "https://www.soutosoares.ba.gov.br", "Diário Oficial do Município (soutosoares.ba.gov.br) — email do gabinete da Prefeitura; email direto da Secretaria de Infraestrutura não publicado");
    ins.run("Souto Soares", "saude", "secretariasaude@soutosoares.ba.gov.br", "https://www.soutosoares.ba.gov.br", "Diário Oficial do Município — Fundo Municipal de Saúde (soutosoares.ba.gov.br)");
    ins.run("Souto Soares", "camara", "camarasoutosoares@hotmail.com", "https://www.cmsoutosoares.ba.gov.br", "Timbre oficial da Câmara Municipal no Diário Oficial (cmsoutosoares.ba.gov.br)");
  } catch {}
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
