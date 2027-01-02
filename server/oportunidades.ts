/**
 * EXPLICAÇÃO DIDÁTICA — server/oportunidades.ts
 * Aba Oportunidades (Jon 02/01/2027): contratante procura profissional,
 * contratado/profissional oferece serviço e comércio divulga — mural da
 * cidade dentro da R.U.A. Interesse chama no bate-papo e notifica o autor.
 * Sem pagamento dentro do app e sem inventar vaga: só o que a pessoa publica.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { randomUUID } from "crypto";
import type { Express, Response } from "express";
import { getDb } from "./db";
import { exigirLogin } from "./auth";

const TIPOS = ["contratante", "profissional", "comercio"];
const CATEGORIAS = ["mecanica", "construcao", "eletrica", "encanamento", "limpeza", "transporte", "tecnologia", "aulas", "beleza", "alimentacao", "agro", "comercio", "outros"];

function garantir() {
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS oportunidades (
      id TEXT PRIMARY KEY, tipo TEXT NOT NULL, titulo TEXT NOT NULL, descricao TEXT NOT NULL,
      categoria TEXT NOT NULL DEFAULT 'outros', cidade TEXT, bairro TEXT, preco TEXT,
      contato TEXT, autor TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'ativa',
      created_at DATETIME DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS oportunidades_interesses (
      oportunidade_id TEXT NOT NULL, username TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now')), PRIMARY KEY (oportunidade_id, username));
  `);
}
const txt = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export function registerOportunidades(app: Express) {
  garantir();
  app.get("/api/oportunidades", exigirLogin, (req: any, res: Response) => {
    garantir();
    const tipo = TIPOS.includes(req.query.tipo) ? req.query.tipo : "";
    const categoria = CATEGORIAS.includes(req.query.categoria) ? req.query.categoria : "";
    const q = txt(req.query.q, 60); const cidade = txt(req.query.cidade, 60);
    const rows = getDb().prepare(`SELECT o.*, (SELECT COUNT(*) FROM oportunidades_interesses i WHERE i.oportunidade_id=o.id) AS interessados,
      EXISTS(SELECT 1 FROM oportunidades_interesses i WHERE i.oportunidade_id=o.id AND i.username=?) AS eu_interesse
      FROM oportunidades o WHERE o.status='ativa'
      ${tipo ? "AND o.tipo=?" : ""} ${categoria ? "AND o.categoria=?" : ""}
      ${cidade ? "AND o.cidade LIKE ?" : ""} ${q ? "AND (o.titulo LIKE ? OR o.descricao LIKE ?)" : ""}
      ORDER BY o.created_at DESC LIMIT 100`)
      .all(req.usuario.username, ...(tipo ? [tipo] : []), ...(categoria ? [categoria] : []), ...(cidade ? [`%${cidade}%`] : []), ...(q ? [`%${q}%`, `%${q}%`] : [])) as any[];
    res.json(rows.map((r) => ({ id: r.id, tipo: r.tipo, titulo: r.titulo, descricao: r.descricao, categoria: r.categoria, cidade: r.cidade, bairro: r.bairro, preco: r.preco, contato: r.contato, autor: r.autor, minha: r.autor === req.usuario.username, interessados: r.interessados, euInteresse: !!r.eu_interesse, createdAt: r.created_at })));
  });

  app.post("/api/oportunidades", exigirLogin, (req: any, res: Response) => {
    garantir();
    const tipo = TIPOS.includes(req.body?.tipo) ? req.body.tipo : "";
    const titulo = txt(req.body?.titulo, 100); const descricao = txt(req.body?.descricao, 1000);
    if (!tipo || titulo.length < 4 || descricao.length < 10) return res.status(400).json({ error: "Escolhe o tipo e descreve melhor (título + descrição)." });
    const id = randomUUID();
    getDb().prepare("INSERT INTO oportunidades (id,tipo,titulo,descricao,categoria,cidade,bairro,preco,contato,autor) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .run(id, tipo, titulo, descricao, CATEGORIAS.includes(req.body?.categoria) ? req.body.categoria : "outros",
        txt(req.body?.cidade, 60) || null, txt(req.body?.bairro, 60) || null, txt(req.body?.preco, 60) || null,
        txt(req.body?.contato, 80) || null, req.usuario.username);
    res.status(201).json({ id });
  });

  app.post("/api/oportunidades/:id/interesse", exigirLogin, (req: any, res: Response) => {
    garantir();
    const op: any = getDb().prepare("SELECT * FROM oportunidades WHERE id=? AND status='ativa'").get(req.params.id);
    if (!op) return res.status(404).json({ error: "Oportunidade não encontrada ou encerrada." });
    if (op.autor === req.usuario.username) return res.status(400).json({ error: "É a tua própria publicação." });
    const r = getDb().prepare("INSERT OR IGNORE INTO oportunidades_interesses (oportunidade_id, username) VALUES (?,?)").run(op.id, req.usuario.username);
    if (Number(r.changes)) {
      const autor: any = getDb().prepare("SELECT id FROM users WHERE username=?").get(op.autor);
      if (autor) { try { getDb().prepare("INSERT INTO notificacoes (id,user_id,tipo,texto,link) VALUES (?,?,?,?,?)")
        .run(randomUUID(), autor.id, "oportunidade", `@${req.usuario.username} tem interesse em: ${op.titulo}`, "/oportunidades"); } catch {} }
    }
    res.json({ ok: true, autor: op.autor });
  });

  app.patch("/api/oportunidades/:id/encerrar", exigirLogin, (req: any, res: Response) => {
    garantir();
    const r = getDb().prepare("UPDATE oportunidades SET status='encerrada' WHERE id=? AND autor=?").run(req.params.id, req.usuario.username);
    if (!Number(r.changes)) return res.status(404).json({ error: "Não encontrada ou não é tua." });
    res.json({ ok: true });
  });
}
