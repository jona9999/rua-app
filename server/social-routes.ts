/**
 * EXPLICAÇÃO DIDÁTICA — server/social-routes.ts
 * O que é: Rotas sociais: comunidades, chat, comentários, likes, moderação, bugs, votos.
 * ⚠️ CUIDADO: autor sempre vem da sessão.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import type { Express, Request, Response } from "express";
import { AGENTES, MCP_TOOLS, mcpCall, buscarRag } from "./agentes";
import { randomUUID, createHash, timingSafeEqual } from "crypto";
import { mkdirSync, writeFileSync, existsSync } from "fs";
import path from "path";
import { getDb } from "./db";
import {
  criarSessao, encerrarSessao, exigirAdmin, exigirLogin, hashSenha,
  linhaParaUsuario, rateLimit, usuarioDaRequisicao, verificarSenha, type UsuarioSessao,
} from "./auth";
import { DIRETRIZES_RESUMO, moderarPublicacao } from "./moderacao";

const UPLOADS = path.join(process.cwd(), "uploads");
mkdirSync(UPLOADS, { recursive: true });

const TIPOS_MIDIA: Record<string, { ext: string; tipo: "imagem" | "video"; maxMb: number; magic: (b: Buffer) => boolean }> = {
  "image/jpeg": { ext: "jpg", tipo: "imagem", maxMb: 8, magic: (b) => b[0] === 0xff && b[1] === 0xd8 },
  "image/png": { ext: "png", tipo: "imagem", maxMb: 8, magic: (b) => b.subarray(0, 4).toString("hex") === "89504e47" },
  "image/webp": { ext: "webp", tipo: "imagem", maxMb: 8, magic: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
  "video/mp4": { ext: "mp4", tipo: "video", maxMb: 25, magic: (b) => b.subarray(4, 8).toString() === "ftyp" },
  "video/webm": { ext: "webm", tipo: "video", maxMb: 25, magic: (b) => b.subarray(0, 4).toString("hex") === "1a45dfa3" },
};

function salvarMidia(base64: string, mime: string): { url: string; tipo: string; buffer: Buffer } | { erro: string } {
  const spec = TIPOS_MIDIA[mime];
  if (!spec) return { erro: "Formato não aceito. Use JPG, PNG, WebP, MP4 ou WebM." };
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length > spec.maxMb * 1024 * 1024) return { erro: `Arquivo maior que ${spec.maxMb} MB.` };
  if (buffer.length < 12 || !spec.magic(buffer)) return { erro: "Arquivo não confere com o formato declarado." };
  let limpo = buffer;
  if (mime === "image/jpeg") { // remove EXIF/GPS (segmentos APP1)
    const partes: Buffer[] = [buffer.subarray(0, 2)]; let i = 2;
    while (i + 4 <= buffer.length && buffer[i] === 0xff && buffer[i + 1] !== 0xda) { const tam = buffer.readUInt16BE(i + 2) + 2; if (buffer[i + 1] !== 0xe1) partes.push(buffer.subarray(i, i + tam)); i += tam; }
    partes.push(buffer.subarray(i)); limpo = Buffer.concat(partes);
  }
  const nome = `${randomUUID()}.${spec.ext}`;
  writeFileSync(path.join(UPLOADS, nome), limpo);
  return { url: `/uploads/${nome}`, tipo: spec.tipo, buffer };
}

function publicacaoJson(row: any) {
  return {
    id: row.id, itemType: "publicacao", userId: row.user_id,
    autor: row.username, handle: row.handle, avatarUrl: row.avatar_url,
    texto: row.texto, categoria: row.categoria, local: row.local,
    lat: row.lat, lng: row.lng, midiaUrl: row.midia_url, midiaTipo: row.midia_tipo,
    altText: row.alt_text, sensivel: !!row.sensivel, status: row.status,
    motivo: row.motivo, likes: row.likes, createdAt: row.created_at, comunidadeId: row.comunidade_id ?? null,
  };
}
const SELECT_PUB = `SELECT p.*, u.username, u.handle, u.avatar_url FROM publicacoes p JOIN users u ON u.id = p.user_id`;

export function registerSocialRoutes(app: Express, emitir: (evento: string, dados: unknown) => void) {
  const db = () => getDb();

  app.get("/uploads/:nome", (req, res) => {
    const nome = path.basename(req.params.nome);
    const arquivo = path.join(UPLOADS, nome);
    if (!existsSync(arquivo)) return res.status(404).json({ error: "Arquivo não encontrado" });
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    return res.sendFile(arquivo);
  });

  // ── Auth ────────────────────────────────────────────────
  app.post("/api/cadastro", rateLimit(10, 15 * 60 * 1000), (req: Request, res: Response) => {
    const { username, password, cidade, bairro } = req.body ?? {};
    if (!username || typeof username !== "string" || username.trim().length < 2)
      return res.status(400).json({ error: "Nome muito curto" });
    if (!password || typeof password !== "string" || password.length < 6)
      return res.status(400).json({ error: "Senha precisa de pelo menos 6 caracteres" });
    if (["jonqls","admin","rua","r.u.a.a.i","defesa civil","prefeitura"].includes(username.trim().toLowerCase()))
      return res.status(403).json({ error: "Nome reservado" });
    if (password.length > 128) return res.status(400).json({ error: "Senha muito longa" });
    if (db().prepare("SELECT id FROM users WHERE lower(username) = lower(?)").get(username.trim()))
      return res.status(409).json({ error: "Usuário já existe" });
    const id = randomUUID();
    const handle = username.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9_]+/g, "_").slice(0, 24);
    db().prepare("INSERT INTO users (id, username, password, handle, cidade, bairro) VALUES (?, ?, ?, ?, ?, ?)")
      .run(id, username.trim(), hashSenha(password), handle, cidade ?? null, bairro ?? null);
    criarSessao(res, id);
    const row = db().prepare("SELECT * FROM users WHERE id = ?").get(id);
    return res.status(201).json(linhaParaUsuario(row));
  });

  app.post("/api/login", rateLimit(20, 15 * 60 * 1000), (req: Request, res: Response) => {
    const { username, password } = req.body ?? {};
    const row = db().prepare("SELECT * FROM users WHERE lower(username) = lower(?)").get(String(username ?? "")) as any;
    if (!row || !verificarSenha(String(password ?? ""), row.password))
      return res.status(401).json({ error: "Credenciais inválidas" });
    if (row.suspenso) return res.status(403).json({ error: "Conta suspensa por violação das diretrizes" });
    criarSessao(res, row.id);
    return res.json(linhaParaUsuario(row));
  });

  // Conta restaurável: o disco free apaga o banco a cada deploy; o aparelho guarda a prova.
  app.post("/api/logout", (req, res) => { encerrarSessao(req, res); res.json({ ok: true }); });
  app.get("/api/me", (req, res) => {
    const usuario = usuarioDaRequisicao(req);
    if (!usuario) return res.status(401).json({ error: "Não autenticado" });
    return res.json(usuario);
  });

  // ── Perfil ──────────────────────────────────────────────
  app.post("/api/conta/senha", exigirLogin, rateLimit(10, 15 * 60 * 1000), (req: Request, res: Response) => {
    const usuario = (req as any).usuario as UsuarioSessao;
    const { atual, nova } = req.body ?? {};
    const row = db().prepare("SELECT password FROM users WHERE id = ?").get(usuario.id) as any;
    if (!row || (!(usuario as any).isAdmin && !verificarSenha(String(atual ?? ""), row.password))) return res.status(401).json({ error: "Senha atual incorreta" });
    if (String(nova ?? "").length < 8 || String(nova).length > 128) return res.status(400).json({ error: "Nova senha: 8 a 128 caracteres" });
    db().prepare("UPDATE users SET password = ? WHERE id = ?").run(hashSenha(String(nova)), usuario.id);
    res.json({ ok: true });
  });

  app.patch("/api/perfil", exigirLogin, rateLimit(20, 60 * 60 * 1000), (req: Request, res: Response) => {
    const usuario = (req as any).usuario as UsuarioSessao;
    const { bio, cidade, bairro, papel, handle, avatarBase64, avatarMime, capaBase64, capaMime } = req.body ?? {};
    let avatarUrl = usuario.avatarUrl; let capaUrl = usuario.capaUrl;
    if (avatarBase64) {
      const r = salvarMidia(avatarBase64, avatarMime);
      if ("erro" in r) return res.status(400).json({ error: r.erro });
      avatarUrl = r.url;
    }
    if (capaBase64) {
      const r = salvarMidia(capaBase64, capaMime);
      if ("erro" in r) return res.status(400).json({ error: r.erro });
      capaUrl = r.url;
    }
    db().prepare(`UPDATE users SET bio = ?, cidade = ?, bairro = ?, papel = ?, handle = ?, avatar_url = ?, capa_url = ? WHERE id = ?`)
      .run(
        String(bio ?? usuario.bio ?? "").slice(0, 280), cidade ?? usuario.cidade, bairro ?? usuario.bairro,
        ["morador", "lideranca", "operacao"].includes(papel) ? papel : usuario.papel,
        String(handle ?? usuario.handle ?? "").replace(/[^a-z0-9_]/gi, "").slice(0, 24) || usuario.handle,
        avatarUrl, capaUrl, usuario.id,
      );
    return res.json(linhaParaUsuario(db().prepare("SELECT * FROM users WHERE id = ?").get(usuario.id)));
  });

  app.get("/api/perfil/:handle", exigirLogin, (req, res) => {
    const row = db().prepare("SELECT * FROM users WHERE lower(handle) = lower(?) OR lower(username) = lower(?)")
      .get(req.params.handle, req.params.handle) as any;
    if (!row) return res.status(404).json({ error: "Perfil não encontrado" });
    const pubs = (db().prepare(`${SELECT_PUB} WHERE p.user_id = ? AND p.status IN ('aprovado','restrito') ORDER BY p.created_at DESC LIMIT 50`)
      .all(row.id) as any[]).map(publicacaoJson);
    const denuncias = db().prepare("SELECT COUNT(*) AS n FROM posts WHERE author = ?").get(row.username) as any;
    const u = linhaParaUsuario(row);
    return res.json({
      perfil: { id: u.id, username: u.username, handle: u.handle, bio: u.bio, cidade: u.cidade, bairro: u.bairro, papel: u.papel, avatarUrl: u.avatarUrl, capaUrl: u.capaUrl },
      stats: { publicacoes: pubs.length, denuncias: denuncias.n },
      publicacoes: pubs,
    });
  });

  app.get("/api/minhas-publicacoes", exigirLogin, (req: Request, res: Response) => {
    const usuario = (req as any).usuario as UsuarioSessao;
    const pubs = (db().prepare(`${SELECT_PUB} WHERE p.user_id = ? ORDER BY p.created_at DESC LIMIT 50`)
      .all(usuario.id) as any[]).map(publicacaoJson);
    return res.json(pubs);
  });

  // ── Publicações ─────────────────────────────────────────
  app.post("/api/publicacoes", exigirLogin, rateLimit(30, 60 * 60 * 1000), async (req: Request, res: Response) => {
    const usuario = (req as any).usuario as UsuarioSessao;
    if (usuario.restritoAte && new Date(usuario.restritoAte) > new Date())
      return res.status(403).json({ error: `Postagem pausada até ${usuario.restritoAte} por violação das diretrizes.` });
    const { texto, categoria, local, lat, lng, altText, sensivel, midiaBase64, midiaMime, comunidadeId } = req.body ?? {};
    let comunidade_id: string | null = null;
    if (comunidadeId) { const m = db().prepare("SELECT 1 FROM comunidade_membros WHERE comunidade_id=? AND user_id=?").get(String(comunidadeId), usuario.id); if (!m) return res.status(403).json({ error: "Entre na comunidade para postar nela" }); comunidade_id = String(comunidadeId); }
    if (!texto || typeof texto !== "string" || texto.trim().length < 2)
      return res.status(400).json({ error: "Escreva algo para publicar" });
    if (texto.length > 2000) return res.status(400).json({ error: "Texto muito longo (máx. 2000)" });

    let midia: { url: string; tipo: string; buffer: Buffer } | null = null;
    if (midiaBase64) {
      const r = salvarMidia(midiaBase64, midiaMime);
      if ("erro" in r) return res.status(400).json({ error: r.erro });
      midia = r;
    }
    const moderacao = await moderarPublicacao({
      texto, sensivelAutor: !!sensivel,
      midia: midia ? { buffer: midia.buffer, tipo: midia.tipo } : null,
    });
    const id = randomUUID();
    db().prepare(`INSERT INTO publicacoes (id, user_id, texto, categoria, local, lat, lng, midia_url, midia_tipo, alt_text, sensivel, status, motivo, comunidade_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, usuario.id, texto.trim(),
        ["comunidade", "infraestrutura", "clima", "desastres", "politica"].includes(categoria) ? categoria : "comunidade",
        local ?? null, typeof lat === "number" ? lat : null, typeof lng === "number" ? lng : null,
        midia?.url ?? null, midia?.tipo ?? null, altText ?? null,
        moderacao.sensivel ? 1 : 0, moderacao.status, moderacao.motivos.join("; ") || null, comunidade_id);
    const pub = publicacaoJson(db().prepare(`${SELECT_PUB} WHERE p.id = ?`).get(id));
    // Menções @usuario geram notificação (sem avisar a si mesmo)
    try {
      const handles = Array.from(new Set((texto.match(/@([a-zA-Z0-9_.]{2,30})/g) ?? []).map((h: string) => h.slice(1).toLowerCase())));
      for (const h of handles) {
        const alvo = db().prepare("SELECT id FROM users WHERE lower(handle)=? OR lower(username)=?").get(h, h) as any;
        if (alvo && alvo.id !== usuario.id)
          db().prepare("INSERT INTO notificacoes (id, user_id, tipo, texto, link) VALUES (?, ?, 'mencao', ?, '/feed')")
            .run(randomUUID(), alvo.id, `@${usuario.username} mencionou você numa publicação`);
      }
    } catch {}
    if (moderacao.status === "aprovado" || moderacao.status === "restrito") emitir("nova_publicacao", pub);
    return res.status(201).json({
      ...pub,
      aviso: moderacao.status === "em_revisao"
        ? "Sua publicação foi para revisão por possível violação das diretrizes e ainda não está pública."
        : moderacao.status === "restrito"
          ? "Publicado com aviso de conteúdo sensível (borrado até a pessoa tocar para ver)."
          : "Publicado!",
    });
  });

  app.get("/api/publicacoes", exigirLogin, (_req, res) => {
    const pubs = (db().prepare(`${SELECT_PUB} WHERE p.status IN ('aprovado','restrito') ORDER BY p.created_at DESC LIMIT 50`)
      .all() as any[]).map(publicacaoJson);
    res.json(pubs);
  });


  // ── Comunidades ─────────────────────────────────────────
  const comunidadeJson = (row: any, userId: string) => ({
    id: row.id, nome: row.nome, descricao: row.descricao, cidade: row.cidade,
    donoId: row.dono_id, dono: row.dono_nome, oficial: !!row.oficial,
    membros: row.membros, posts: row.posts, online: row.online ?? 0, capa: row.capa ?? null,
    tags: row.tags ? String(row.tags).split(',').map((t: string) => t.trim()).filter(Boolean) : [], souMembro: !!row.sou_membro,
    souDono: row.dono_id === userId, createdAt: row.created_at,
  });
  const SELECT_COM = `SELECT c.*, u.username AS dono_nome,
    (SELECT COUNT(*) FROM comunidade_membros m WHERE m.comunidade_id = c.id) AS membros,
    (SELECT COUNT(*) FROM publicacoes p WHERE p.comunidade_id = c.id AND p.status IN ('aprovado','restrito')) AS posts,
    (SELECT COUNT(*) FROM comunidade_membros mo JOIN users uo ON uo.id = mo.user_id
      WHERE mo.comunidade_id = c.id AND uo.ultimo_acesso > datetime('now','-15 minutes')) AS online,
    EXISTS(SELECT 1 FROM comunidade_membros m2 WHERE m2.comunidade_id = c.id AND m2.user_id = ?) AS sou_membro
    FROM comunidades c JOIN users u ON u.id = c.dono_id`;

  app.get("/api/comunidades", exigirLogin, (req: any, res: Response) => {
    const rows = db().prepare(`${SELECT_COM} ORDER BY c.oficial DESC, membros DESC, c.created_at ASC`).all(req.usuario.id) as any[];
    res.json(rows.map((r) => comunidadeJson(r, req.usuario.id)));
  });
  app.post("/api/comunidades", exigirLogin, rateLimit(5, 60 * 60 * 1000), (req: any, res: Response) => {
    const nome = String(req.body?.nome ?? "").trim();
    const descricao = String(req.body?.descricao ?? "").trim();
    const cidade = String(req.body?.cidade ?? "").trim();
    if (nome.length < 3 || nome.length > 60) return res.status(400).json({ error: "Nome da comunidade: 3 a 60 caracteres" });
    if (descricao.length > 300) return res.status(400).json({ error: "Descrição muito longa (máx. 300)" });
    if (cidade.length > 80) return res.status(400).json({ error: "Cidade muito longa" });
    if (db().prepare("SELECT id FROM comunidades WHERE lower(nome) = lower(?)").get(nome))
      return res.status(409).json({ error: "Já existe uma comunidade com esse nome" });
    const capaBruta = String(req.body?.capa ?? "").trim();
    const capa = /^\/comunidades\/[a-z0-9-]+\.webp$/.test(capaBruta) ? capaBruta : null;
    const tags = String(req.body?.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 4).join(",").slice(0, 80) || null;
    const id = randomUUID();
    db().prepare("INSERT INTO comunidades (id, nome, descricao, cidade, dono_id, capa, tags) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(id, nome, descricao || null, cidade || null, req.usuario.id, capa, tags);
    db().prepare("INSERT INTO comunidade_membros (comunidade_id, user_id, papel) VALUES (?, ?, 'dono')").run(id, req.usuario.id);
    const row = db().prepare(`${SELECT_COM} WHERE c.id = ?`).get(req.usuario.id, id) as any;
    return res.status(201).json(comunidadeJson(row, req.usuario.id));
  });
  app.get("/api/comunidades/:id", exigirLogin, (req: any, res: Response) => {
    const row = db().prepare(`${SELECT_COM} WHERE c.id = ?`).get(req.usuario.id, req.params.id) as any;
    if (!row) return res.status(404).json({ error: "Comunidade não encontrada" });
    const pubs = (db().prepare(`${SELECT_PUB} WHERE p.comunidade_id = ? AND p.status IN ('aprovado','restrito') ORDER BY p.created_at DESC LIMIT 50`)
      .all(req.params.id) as any[]).map(publicacaoJson);
    res.json({ ...comunidadeJson(row, req.usuario.id), publicacoes: pubs });
  });
  app.post("/api/comunidades/:id/entrar", exigirLogin, rateLimit(30, 60 * 60 * 1000), (req: any, res: Response) => {
    const com = db().prepare("SELECT id FROM comunidades WHERE id = ?").get(req.params.id);
    if (!com) return res.status(404).json({ error: "Comunidade não encontrada" });
    db().prepare("INSERT OR IGNORE INTO comunidade_membros (comunidade_id, user_id) VALUES (?, ?)").run(req.params.id, req.usuario.id);
    const row = db().prepare(`${SELECT_COM} WHERE c.id = ?`).get(req.usuario.id, req.params.id) as any;
    res.json(comunidadeJson(row, req.usuario.id));
  });
  app.post("/api/comunidades/:id/sair", exigirLogin, rateLimit(30, 60 * 60 * 1000), (req: any, res: Response) => {
    const com = db().prepare("SELECT dono_id FROM comunidades WHERE id = ?").get(req.params.id) as any;
    if (!com) return res.status(404).json({ error: "Comunidade não encontrada" });
    if (com.dono_id === req.usuario.id) return res.status(400).json({ error: "Quem criou a comunidade não sai dela" });
    db().prepare("DELETE FROM comunidade_membros WHERE comunidade_id = ? AND user_id = ?").run(req.params.id, req.usuario.id);
    const row = db().prepare(`${SELECT_COM} WHERE c.id = ?`).get(req.usuario.id, req.params.id) as any;
    res.json(comunidadeJson(row, req.usuario.id));
  });
  // Dono modera: remover post da própria comunidade
  app.delete("/api/comunidades/:id/publicacoes/:pubId", exigirLogin, rateLimit(60, 60 * 60 * 1000), (req: any, res: Response) => {
    const com = db().prepare("SELECT dono_id FROM comunidades WHERE id = ?").get(req.params.id) as any;
    if (!com) return res.status(404).json({ error: "Comunidade não encontrada" });
    if (com.dono_id !== req.usuario.id && !req.usuario.isAdmin) return res.status(403).json({ error: "Só quem criou a comunidade modera" });
    db().prepare("UPDATE publicacoes SET status='removido', motivo='removido pela moderação da comunidade' WHERE id=? AND comunidade_id=?")
      .run(req.params.pubId, req.params.id);
    res.json({ ok: true });
  });


  // ── Encaminhar denúncia ao órgão (Secretaria / Câmara) ──
  app.get("/api/orgaos", exigirLogin, (req: any, res: Response) => {
    const cidade = String(req.query.cidade ?? "Souto Soares").slice(0, 80);
    const rows = db().prepare("SELECT * FROM orgaos_cidade WHERE lower(cidade) = lower(?)").all(cidade) as any[];
    res.json({ cidade, orgaos: rows.map((r) => ({ orgao: r.orgao, email: r.email, site: r.site, fonte: r.fonte })) });
  });
  app.post("/api/orgaos", exigirLogin, exigirAdmin, rateLimit(30, 60 * 60 * 1000), (req: any, res: Response) => {
    const cidade = String(req.body?.cidade ?? "").trim(); const orgao = String(req.body?.orgao ?? "");
    const email = String(req.body?.email ?? "").trim(); const site = String(req.body?.site ?? "").trim();
    if (!cidade || !["secretaria","camara","saude","delegacia_mulher","delegacia","meio_ambiente","educacao","transporte"].includes(orgao)) return res.status(400).json({ error: "cidade e orgao (secretaria|camara) obrigatórios" });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "email inválido" });
    db().prepare("INSERT INTO orgaos_cidade (cidade, uf, orgao, email, site, fonte) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(cidade, orgao) DO UPDATE SET email=excluded.email, site=excluded.site, fonte=excluded.fonte")
      .run(cidade, String(req.body?.uf ?? "").slice(0, 2) || null, orgao, email || null, site || null, String(req.body?.fonte ?? "cadastrado pelo admin").slice(0, 300));
    res.json({ ok: true });
  });
  app.post("/api/publicacoes/:id/encaminhar", exigirLogin, rateLimit(30, 60 * 60 * 1000), (req: any, res: Response) => {
    const orgao = String(req.body?.orgao ?? "");
    if (!["secretaria","camara","saude","delegacia_mulher","delegacia","meio_ambiente","educacao","transporte"].includes(orgao)) return res.status(400).json({ error: "orgao inválido" });
    const pub = db().prepare("SELECT id FROM publicacoes WHERE id = ?").get(req.params.id);
    if (!pub) return res.status(404).json({ error: "Publicação não encontrada" });
    db().prepare("INSERT OR IGNORE INTO encaminhamentos (id, publicacao_id, user_id, orgao, cidade) VALUES (?, ?, ?, ?, ?)")
      .run(randomUUID(), req.params.id, req.usuario.id, orgao, String(req.body?.cidade ?? "").slice(0, 80) || null);
    const total = (db().prepare("SELECT COUNT(*) AS t FROM encaminhamentos WHERE publicacao_id = ? AND orgao = ?").get(req.params.id, orgao) as any).t;
    res.json({ ok: true, orgao, encaminhamentos: total, status: "encaminhada ao órgão" });
  });

  // ── Saúde: faltas por hospital/UBS registradas pela comunidade ──
  // Sem dado inventado: só entra o que usuário logado registrar. Sem nome de paciente.
  const faltaJson = (r: any, userId: string) => ({
    id: r.id, hospital: r.hospital, cidade: r.cidade, tipo: r.tipo, item: r.item,
    descricao: r.descricao, gravidade: r.gravidade, status: r.status,
    autor: r.username, meu: r.user_id === userId, createdAt: r.created_at, resolvidaAt: r.resolvida_at,
  });
  app.get("/api/saude-faltas", exigirLogin, (req: any, res: Response) => {
    const cidade = String(req.query.cidade ?? "").trim().slice(0, 80);
    const rows = (cidade
      ? db().prepare("SELECT f.*, u.username FROM saude_faltas f JOIN users u ON u.id=f.user_id WHERE lower(f.cidade)=lower(?) ORDER BY f.status='resolvida', f.created_at DESC LIMIT 200").all(cidade)
      : db().prepare("SELECT f.*, u.username FROM saude_faltas f JOIN users u ON u.id=f.user_id ORDER BY f.status='resolvida', f.created_at DESC LIMIT 200").all()) as any[];
    res.json(rows.map((r) => faltaJson(r, req.usuario.id)));
  });
  app.post("/api/saude-faltas", exigirLogin, rateLimit(20, 60 * 60 * 1000), (req: any, res: Response) => {
    const hospital = String(req.body?.hospital ?? "").trim();
    const cidade = String(req.body?.cidade ?? "").trim();
    const tipo = String(req.body?.tipo ?? "");
    const item = String(req.body?.item ?? "").trim();
    const descricao = String(req.body?.descricao ?? "").trim();
    const gravidade = ["baixa", "media", "alta", "critica"].includes(req.body?.gravidade) ? req.body.gravidade : "media";
    if (hospital.length < 3 || hospital.length > 120) return res.status(400).json({ error: "Nome do hospital/UBS: 3 a 120 caracteres" });
    if (cidade.length < 2 || cidade.length > 80) return res.status(400).json({ error: "Cidade obrigatória" });
    if (!["medicamento", "equipamento", "infraestrutura", "outro"].includes(tipo)) return res.status(400).json({ error: "Tipo: medicamento, equipamento, infraestrutura ou outro" });
    if (item.length < 2 || item.length > 160) return res.status(400).json({ error: "O que está faltando: 2 a 160 caracteres" });
    if (descricao.length > 800) return res.status(400).json({ error: "Descrição muito longa (máx. 800)" });
    const id = randomUUID();
    db().prepare("INSERT INTO saude_faltas (id, user_id, hospital, cidade, tipo, item, descricao, gravidade) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, req.usuario.id, hospital, cidade, tipo, item, descricao || null, gravidade);
    const row = db().prepare("SELECT f.*, u.username FROM saude_faltas f JOIN users u ON u.id=f.user_id WHERE f.id=?").get(id) as any;
    return res.status(201).json(faltaJson(row, req.usuario.id));
  });
  app.patch("/api/saude-faltas/:id", exigirLogin, rateLimit(30, 60 * 60 * 1000), (req: any, res: Response) => {
    const row = db().prepare("SELECT * FROM saude_faltas WHERE id=?").get(req.params.id) as any;
    if (!row) return res.status(404).json({ error: "Registro não encontrado" });
    if (row.user_id !== req.usuario.id && !req.usuario.isAdmin) return res.status(403).json({ error: "Só quem registrou (ou admin) marca como resolvido" });
    const resolvida = req.body?.status !== "aberta";
    db().prepare("UPDATE saude_faltas SET status=?, resolvida_at=? WHERE id=?")
      .run(resolvida ? "resolvida" : "aberta", resolvida ? new Date().toISOString() : null, req.params.id);
    res.json({ ok: true, status: resolvida ? "resolvida" : "aberta" });
  });

  // ── Rede social: seguir, bloquear, busca, notificações, salvos, stories ──
  const usuarioPorHandle = (h: string) => db().prepare("SELECT id, username, handle, avatar_url, cidade FROM users WHERE lower(handle)=lower(?) OR lower(username)=lower(?)").get(h, h) as any;
  app.post("/api/seguir/:handle", exigirLogin, rateLimit(60, 60 * 60 * 1000), (req: any, res: Response) => {
    const alvo = usuarioPorHandle(req.params.handle);
    if (!alvo) return res.status(404).json({ error: "Usuário não encontrado" });
    if (alvo.id === req.usuario.id) return res.status(400).json({ error: "Você não segue você mesmo" });
    const ja = db().prepare("SELECT 1 FROM seguidores WHERE seguidor_id=? AND seguido_id=?").get(req.usuario.id, alvo.id);
    if (ja) { db().prepare("DELETE FROM seguidores WHERE seguidor_id=? AND seguido_id=?").run(req.usuario.id, alvo.id); return res.json({ seguindo: false }); }
    db().prepare("INSERT OR IGNORE INTO seguidores (seguidor_id, seguido_id) VALUES (?, ?)").run(req.usuario.id, alvo.id);
    db().prepare("INSERT INTO notificacoes (id, user_id, tipo, texto, link) VALUES (?, ?, 'seguidor', ?, '/perfil')")
      .run(randomUUID(), alvo.id, `@${req.usuario.username} começou a seguir você`);
    return res.json({ seguindo: true });
  });
  app.post("/api/bloquear/:handle", exigirLogin, rateLimit(30, 60 * 60 * 1000), (req: any, res: Response) => {
    const alvo = usuarioPorHandle(req.params.handle);
    if (!alvo) return res.status(404).json({ error: "Usuário não encontrado" });
    if (alvo.id === req.usuario.id) return res.status(400).json({ error: "Você não bloqueia você mesmo" });
    const ja = db().prepare("SELECT 1 FROM bloqueios WHERE user_id=? AND bloqueado_id=?").get(req.usuario.id, alvo.id);
    if (ja) { db().prepare("DELETE FROM bloqueios WHERE user_id=? AND bloqueado_id=?").run(req.usuario.id, alvo.id); return res.json({ bloqueado: false }); }
    db().prepare("INSERT OR IGNORE INTO bloqueios (user_id, bloqueado_id) VALUES (?, ?)").run(req.usuario.id, alvo.id);
    db().prepare("DELETE FROM seguidores WHERE (seguidor_id=? AND seguido_id=?) OR (seguidor_id=? AND seguido_id=?)").run(req.usuario.id, alvo.id, alvo.id, req.usuario.id);
    return res.json({ bloqueado: true });
  });
  app.get("/api/busca", exigirLogin, (req: any, res: Response) => {
    const q = String(req.query.q ?? "").trim().slice(0, 60);
    if (q.length < 2) return res.json({ pessoas: [], comunidades: [], publicacoes: [] });
    const like = `%${q.replace(/^[@#]/, "")}%`;
    const pessoas = (db().prepare(`SELECT u.username, u.handle, u.avatar_url, u.cidade,
      EXISTS(SELECT 1 FROM seguidores s WHERE s.seguidor_id=? AND s.seguido_id=u.id) AS seguindo,
      EXISTS(SELECT 1 FROM bloqueios b WHERE b.user_id=? AND b.bloqueado_id=u.id) AS bloqueado,
      (SELECT COUNT(*) FROM seguidores s2 WHERE s2.seguido_id=u.id) AS seguidores
      FROM users u WHERE u.username LIKE ? OR u.handle LIKE ? ORDER BY seguidores DESC LIMIT 20`)
      .all(req.usuario.id, req.usuario.id, like, like) as any[])
      .map((r) => ({ username: r.username, handle: r.handle, avatarUrl: r.avatar_url, cidade: r.cidade, seguindo: !!r.seguindo, bloqueado: !!r.bloqueado, seguidores: r.seguidores }));
    const comunidades = (db().prepare("SELECT id, nome, cidade, oficial FROM comunidades WHERE nome LIKE ? OR tags LIKE ? LIMIT 20").all(like, like) as any[])
      .map((r) => ({ id: r.id, nome: r.nome, cidade: r.cidade, oficial: !!r.oficial }));
    const publicacoes = (db().prepare(`${SELECT_PUB} WHERE p.status IN ('aprovado','restrito') AND p.texto LIKE ? ORDER BY p.created_at DESC LIMIT 20`).all(like) as any[]).map(publicacaoJson);
    res.json({ pessoas, comunidades, publicacoes });
  });
  app.get("/api/notificacoes", exigirLogin, (req: any, res: Response) => {
    const rows = db().prepare("SELECT * FROM notificacoes WHERE user_id=? ORDER BY created_at DESC LIMIT 50").all(req.usuario.id) as any[];
    res.json({ naoLidas: rows.filter((r) => !r.lida).length, itens: rows.map((r) => ({ id: r.id, tipo: r.tipo, texto: r.texto, link: r.link, lida: !!r.lida, createdAt: r.created_at })) });
  });
  app.patch("/api/notificacoes/ler", exigirLogin, (req: any, res: Response) => {
    db().prepare("UPDATE notificacoes SET lida=1 WHERE user_id=?").run(req.usuario.id);
    res.json({ ok: true });
  });
  app.post("/api/salvos/:id", exigirLogin, (req: any, res: Response) => {
    const pub = db().prepare("SELECT id FROM publicacoes WHERE id=?").get(req.params.id);
    if (!pub) return res.status(404).json({ error: "Publicação não encontrada" });
    const ja = db().prepare("SELECT 1 FROM salvos WHERE user_id=? AND publicacao_id=?").get(req.usuario.id, req.params.id);
    if (ja) { db().prepare("DELETE FROM salvos WHERE user_id=? AND publicacao_id=?").run(req.usuario.id, req.params.id); return res.json({ salvo: false }); }
    db().prepare("INSERT OR IGNORE INTO salvos (user_id, publicacao_id) VALUES (?, ?)").run(req.usuario.id, req.params.id);
    return res.json({ salvo: true });
  });
  app.get("/api/salvos", exigirLogin, (req: any, res: Response) => {
    const rows = db().prepare(`${SELECT_PUB} JOIN salvos s ON s.publicacao_id=p.id WHERE s.user_id=? ORDER BY s.created_at DESC LIMIT 50`).all(req.usuario.id) as any[];
    res.json(rows.map(publicacaoJson));
  });
  app.get("/api/stories", exigirLogin, (_req: any, res: Response) => {
    const rows = db().prepare(`SELECT st.id, st.texto, st.created_at, u.username, u.handle, u.avatar_url
      FROM stories st JOIN users u ON u.id=st.user_id
      WHERE st.created_at > datetime('now','-24 hours') ORDER BY st.created_at DESC LIMIT 50`).all() as any[];
    res.json(rows.map((r) => ({ id: r.id, texto: r.texto, autor: r.username, handle: r.handle, avatarUrl: r.avatar_url, createdAt: r.created_at })));
  });
  app.post("/api/stories", exigirLogin, rateLimit(20, 60 * 60 * 1000), (req: any, res: Response) => {
    const texto = String(req.body?.texto ?? "").trim().slice(0, 280);
    if (texto.length < 2) return res.status(400).json({ error: "Escreve o status (até 280 caracteres)" });
    const id = randomUUID();
    db().prepare("INSERT INTO stories (id, user_id, texto) VALUES (?, ?, ?)").run(id, req.usuario.id, texto);
    return res.status(201).json({ id, texto });
  });

  app.get("/api/votos", exigirLogin, (_req, res) => {
    db().exec("CREATE TABLE IF NOT EXISTS votos_feed (item_id TEXT NOT NULL, username TEXT NOT NULL, valor INTEGER NOT NULL, PRIMARY KEY (item_id, username))");
    const rows = db().prepare("SELECT item_id, SUM(valor) AS total FROM votos_feed GROUP BY item_id").all() as any[];
    res.json(Object.fromEntries(rows.map((r) => [r.item_id, r.total])));
  });
  app.post("/api/votos", exigirLogin, rateLimit(120, 60 * 1000), (req: Request, res: Response) => {
    const usuario = (req as any).usuario as UsuarioSessao;
    const item = String(req.body?.item ?? "").slice(0, 200); const valor = req.body?.valor === -1 ? -1 : 1;
    if (!item) return res.status(400).json({ error: "item obrigatório" });
    db().exec("CREATE TABLE IF NOT EXISTS votos_feed (item_id TEXT NOT NULL, username TEXT NOT NULL, valor INTEGER NOT NULL, PRIMARY KEY (item_id, username))");
    db().prepare("INSERT INTO votos_feed (item_id, username, valor) VALUES (?, ?, ?) ON CONFLICT(item_id, username) DO UPDATE SET valor = excluded.valor").run(item, usuario.username, valor);
    const total = (db().prepare("SELECT COALESCE(SUM(valor),0) AS t FROM votos_feed WHERE item_id = ?").get(item) as any).t;
    res.json({ item, total });
  });

  app.post("/api/publicacoes/:id/denunciar", exigirLogin, (req: Request, res: Response) => {
    const usuario = (req as any).usuario as UsuarioSessao;
    const pub = db().prepare("SELECT p.*, u.username AS autor FROM publicacoes p JOIN users u ON u.id = p.user_id WHERE p.id = ?").get(req.params.id) as any;
    if (!pub) return res.status(404).json({ error: "Publicação não encontrada" });
    const ja = db().prepare("SELECT id FROM denuncias_conteudo WHERE publicacao_id = ? AND denunciante_id = ?").get(pub.id, usuario.id);
    if (ja) return res.json({ ok: true, jaDenunciou: true });
    db().prepare("INSERT INTO denuncias_conteudo (id, publicacao_id, denunciante_id, motivo) VALUES (?, ?, ?, ?)")
      .run(randomUUID(), pub.id, usuario.id, String(req.body?.motivo ?? "conteúdo inapropriado").slice(0, 200));
    const total = (db().prepare("SELECT COUNT(*) AS n FROM denuncias_conteudo WHERE publicacao_id = ?").get(pub.id) as any).n;
    if (total >= 3 && pub.status === "aprovado") {
      db().prepare("UPDATE publicacoes SET status = 'em_revisao', motivo = 'múltiplas denúncias da comunidade' WHERE id = ?").run(pub.id);
    }
    return res.json({ ok: true, denuncias: total, emRevisao: total >= 3 });
  });

  // ── Moderação (admin) ───────────────────────────────────
  app.get("/api/moderacao/fila", exigirLogin, exigirAdmin, (_req, res) => {
    const fila = (db().prepare(`${SELECT_PUB} WHERE p.status IN ('em_revisao','restrito') ORDER BY p.created_at DESC LIMIT 50`)
      .all() as any[]).map(publicacaoJson);
    const denuncias = db().prepare(
      `SELECT d.*, p.texto FROM denuncias_conteudo d JOIN publicacoes p ON p.id = d.publicacao_id ORDER BY d.created_at DESC LIMIT 50`,
    ).all();
    res.json({ fila, denuncias });
  });

  app.post("/api/moderacao/:id/:acao", exigirLogin, exigirAdmin, (req: Request, res: Response) => {
    const admin = (req as any).usuario as UsuarioSessao;
    const pub = db().prepare("SELECT p.*, u.username AS autor FROM publicacoes p JOIN users u ON u.id = p.user_id WHERE p.id = ?").get(req.params.id) as any;
    if (!pub) return res.status(404).json({ error: "Publicação não encontrada" });
    const acao = req.params.acao;
    if (acao === "aprovar") db().prepare("UPDATE publicacoes SET status = 'aprovado' WHERE id = ?").run(pub.id);
    else if (acao === "restringir") db().prepare("UPDATE publicacoes SET status = 'restrito', sensivel = 1 WHERE id = ?").run(pub.id);
    else if (acao === "remover") {
      db().prepare("UPDATE publicacoes SET status = 'removido' WHERE id = ?").run(pub.id);
      const autor = db().prepare("SELECT * FROM users WHERE id = ?").get(pub.user_id) as any;
      const strikes = (autor.strikes ?? 0) + 1;
      const pausa = strikes >= 3 ? new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString() : autor.restrito_ate;
      db().prepare("UPDATE users SET strikes = ?, restrito_ate = ?, suspenso = ? WHERE id = ?")
        .run(strikes, pausa, strikes >= 5 ? 1 : autor.suspenso, pub.user_id);
    } else return res.status(400).json({ error: "Ação inválida" });
    db().prepare("INSERT INTO moderacao_log (id, publicacao_id, ator, acao) VALUES (?, ?, ?, ?)")
      .run(randomUUID(), pub.id, admin.username, acao);
    return res.json({ ok: true });
  });

  // ── Bate-papo: conversas e grupos ──
  const membroDe = (id: string, username: string) => !!db().prepare("SELECT 1 FROM conversa_membros WHERE conversa_id = ? AND username = ?").get(id, username);
  app.get("/api/chat/conversas", exigirLogin, (req: any, res: Response) => {
    const rows = db().prepare(`SELECT c.*, (SELECT texto FROM mensagens WHERE conversa_id = c.id ORDER BY created_at DESC LIMIT 1) AS ultima,
      (SELECT COUNT(*) FROM mensagens msg WHERE msg.conversa_id = c.id AND msg.autor <> ?
        AND msg.created_at > COALESCE((SELECT lido_ate FROM chat_leituras WHERE conversa_id = c.id AND username = ?), '1970-01-01')) AS nao_lidas
      FROM conversas c JOIN conversa_membros m ON m.conversa_id = c.id WHERE m.username = ? ORDER BY c.created_at DESC`).all(req.usuario.username, req.usuario.username, req.usuario.username) as any[];
    return res.json(rows.map((r) => { const membros = (db().prepare("SELECT m.username, u.ultimo_acesso FROM conversa_membros m LEFT JOIN users u ON u.username=m.username WHERE m.conversa_id = ?").all(r.id) as any[]);
      const online = membros.filter((m) => m.username !== req.usuario.username && m.ultimo_acesso && Date.now() - new Date(m.ultimo_acesso.replace(' ', 'T') + 'Z').getTime() < 15*60*1000).map((m) => m.username);
      return { id: r.id, tipo: r.tipo, nome: r.nome, ultima: r.ultima, naoLidas: r.nao_lidas ?? 0, membros: membros.map((m) => m.username), online }; }));
  });
  app.post("/api/chat/conversas", exigirLogin, (req: any, res: Response) => {
    const { tipo, nome, membros } = req.body ?? {};
    const lista = Array.isArray(membros) ? membros.map((m: unknown) => String(m).trim().toLowerCase()).filter(Boolean) : [];
    const existentes = lista.filter((u: string) => db().prepare("SELECT 1 FROM users WHERE username = ?").get(u));
    if (tipo === "dm" && !existentes.length) return res.status(404).json({ error: "Usuário não encontrado. Confira o @." });
    if (tipo === "grupo" && !String(nome ?? "").trim()) return res.status(400).json({ error: "Dá um nome pro grupo." });
    const id = randomUUID();
    const titulo = tipo === "grupo" ? String(nome).trim().slice(0, 80) : `@${existentes[0]}`;
    db().prepare("INSERT INTO conversas (id, tipo, nome, criado_por) VALUES (?, ?, ?, ?)").run(id, tipo === "grupo" ? "grupo" : "dm", titulo, req.usuario.username);
    [req.usuario.username, ...existentes].forEach((u) => db().prepare("INSERT OR IGNORE INTO conversa_membros VALUES (?, ?)").run(id, u));
    return res.json({ id });
  });
  app.get("/api/chat/conversas/:id/mensagens", exigirLogin, (req: any, res: Response) => {
    if (!membroDe(req.params.id, req.usuario.username)) return res.status(403).json({ error: "Você não está nesta conversa." });
    try { db().prepare("INSERT INTO chat_leituras (conversa_id, username, lido_ate) VALUES (?, ?, datetime('now')) ON CONFLICT(conversa_id, username) DO UPDATE SET lido_ate = datetime('now')").run(req.params.id, req.usuario.username); } catch {}
    return res.json(db().prepare("SELECT id, autor, texto, created_at FROM mensagens WHERE conversa_id = ? ORDER BY created_at ASC LIMIT 200").all(req.params.id));
  });
  app.post("/api/chat/conversas/:id/mensagens", exigirLogin, rateLimit(120, 60 * 1000), (req: any, res: Response) => {
    if (!membroDe(req.params.id, req.usuario.username)) return res.status(403).json({ error: "Você não está nesta conversa." });
    const texto = String(req.body?.texto ?? "").trim().slice(0, 2000);
    if (!texto) return res.status(400).json({ error: "Mensagem vazia." });
    const id = randomUUID();
    db().prepare("INSERT INTO mensagens (id, conversa_id, autor, texto) VALUES (?, ?, ?, ?)").run(id, req.params.id, req.usuario.username, texto);
    emitir("chat_mensagem", { conversaId: req.params.id });
    return res.json({ id });
  });
  app.delete("/api/chat/conversas/:id/mensagens/:msgId", exigirLogin, (req: any, res: Response) => {
    const r = db().prepare("DELETE FROM mensagens WHERE id=? AND conversa_id=? AND autor=?").run(req.params.msgId, req.params.id, req.usuario.username);
    if (!Number(r.changes)) return res.status(404).json({ error: "Mensagem não encontrada ou não é tua." });
    return res.json({ ok: true });
  });
  app.post("/api/chat/conversas/:id/sair", exigirLogin, (req: any, res: Response) => {
    if (!membroDe(req.params.id, req.usuario.username)) return res.status(403).json({ error: "Você não está nesta conversa." });
    db().prepare("DELETE FROM conversa_membros WHERE conversa_id=? AND username=?").run(req.params.id, req.usuario.username);
    return res.json({ ok: true });
  });


  // Acesso admin do dono por link secreto (só o hash fica no código).
  app.get("/api/admin-acesso", rateLimit(5, 15 * 60 * 1000), (req, res) => {
    const chave = String(req.query.chave ?? "");
    const esperado = Buffer.from("e3c5274598f64defec33f5a45694350fc6b3f14a5d49045e00473dc61c1584b5", "hex");
    const calculado = createHash("sha256").update(chave).digest();
    if (calculado.length !== esperado.length || !timingSafeEqual(calculado, esperado)) return res.status(403).send("Acesso negado");
    let admin = db().prepare("SELECT * FROM users WHERE username = 'jonqls'").get() as any;
    if (!admin) {
      const id = randomUUID();
      db().prepare("INSERT INTO users (id, username, password, handle, papel) VALUES (?, 'jonqls', ?, 'jonqls', 'admin')").run(id, hashSenha(randomUUID()));
      admin = db().prepare("SELECT * FROM users WHERE id = ?").get(id);
    }
    criarSessao(res, admin.id);
    return res.redirect("/");
  });

  app.post("/api/bugs", exigirLogin, rateLimit(10, 60 * 60 * 1000), (req: any, res: Response) => {
    const descricao = String(req.body?.descricao ?? "").trim().slice(0, 1000);
    if (descricao.length < 5) return res.status(400).json({ error: "Descreve o bug rapidinho" });
    db().prepare("INSERT INTO bug_reports (id, autor, descricao, pagina) VALUES (?, ?, ?, ?)").run(randomUUID(), req.usuario.username, descricao, String(req.body?.pagina ?? "").slice(0, 200));
    return res.json({ ok: true });
  });
  app.get("/api/bugs", exigirLogin, exigirAdmin, (_req, res) => res.json(db().prepare("SELECT * FROM bug_reports ORDER BY created_at DESC LIMIT 100").all()));
  app.post("/api/publicacoes/:id/validar", exigirLogin, exigirAdmin, (req: any, res: Response) => {
    const pub = db().prepare("SELECT p.*, u.username AS autor FROM publicacoes p JOIN users u ON u.id = p.user_id WHERE p.id = ?").get(req.params.id) as any;
    if (!pub) return res.status(404).json({ error: "Publicação não encontrada" });
    const real = req.body?.real !== false;
    if (real && !pub.validada) {
      db().prepare("UPDATE publicacoes SET validada = 1 WHERE id = ?").run(pub.id);
      db().prepare("INSERT INTO usuarios (nome, pontos, post_count) VALUES (?, 10, 0) ON CONFLICT(nome) DO UPDATE SET pontos = pontos + 10").run(pub.autor);
    }
    return res.json({ ok: true, real, pontos: real ? 10 : 0 });
  });
  app.get("/api/agentes", exigirLogin, (_req, res) => res.json({ agentes: AGENTES }));
  app.post("/api/rag", exigirLogin, rateLimit(30, 60 * 1000), (req: any, res: Response) => res.json({ resultados: buscarRag(String(req.body?.pergunta ?? "")) }));
  app.post("/api/mcp", exigirLogin, exigirAdmin, (req: any, res: Response) => {
    const { id, method, params } = req.body ?? {};
    try {
      if (method === "tools/list") return res.json({ jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } });
      if (method === "tools/call") return res.json({ jsonrpc: "2.0", id, result: mcpCall(params?.name, params?.arguments) });
      return res.json({ jsonrpc: "2.0", id, error: { code: -32601, message: "Método não suportado" } });
    } catch (e: any) { return res.json({ jsonrpc: "2.0", id, error: { code: -32000, message: e.message } }); }
  });
  app.get("/api/health", (_req, res) => res.json({ ok: true, servico: "R.U.A.", hora: new Date().toISOString() }));
  app.get("/api/diretrizes", (_req, res) => res.json({ diretrizes: DIRETRIZES_RESUMO }));
}
