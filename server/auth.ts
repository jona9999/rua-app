/**
 * EXPLICAÇÃO DIDÁTICA — server/auth.ts
 * O que é: Cadastro, login, sessão segura, nome reservado do admin, acesso secreto do Jon.
 * ⛔ NÃO MEXER: senha com hash+salt, cookie httpOnly, segredo nunca no código/chat.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "crypto";
import type { NextFunction, Request, Response } from "express";
import { getDb } from "./db";

/** Auth de verdade: senha com scrypt + sal, sessão opaca em cookie httpOnly. */
export function hashSenha(senha: string): string {
  const sal = randomBytes(16).toString("hex");
  const hash = scryptSync(senha, sal, 64).toString("hex");
  return `scrypt$${sal}$${hash}`;
}

export function verificarSenha(senha: string, armazenada: string): boolean {
  if (!armazenada.startsWith("scrypt$")) return false; // legado texto puro: exige redefinir
  const [, sal, hash] = armazenada.split("$");
  const calculado = scryptSync(senha, sal, 64);
  const esperado = Buffer.from(hash, "hex");
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}

export type UsuarioSessao = {
  id: string; username: string; handle: string | null; bio: string | null;
  cidade: string | null; bairro: string | null; papel: string;
  avatarUrl: string | null; capaUrl: string | null;
  strikes: number; restritoAte: string | null; suspenso: number; isAdmin: boolean;
};

const ADMINS = (process.env.ADMIN_USERNAMES || "jonqls").split(",").map((s) => s.trim().toLowerCase());

export function linhaParaUsuario(row: any): UsuarioSessao {
  return {
    id: row.id, username: row.username, handle: row.handle ?? null, bio: row.bio ?? null,
    cidade: row.cidade ?? null, bairro: row.bairro ?? null, papel: row.papel ?? "morador",
    avatarUrl: row.avatar_url ?? null, capaUrl: row.capa_url ?? null,
    strikes: row.strikes ?? 0, restritoAte: row.restrito_ate ?? null,
    suspenso: row.suspenso ?? 0, isAdmin: ADMINS.includes(String(row.username).toLowerCase()),
  };
}

function tokenHash(token: string) { return createHash("sha256").update(token).digest("hex"); }

export function criarSessao(res: Response, userId: string) {
  const token = randomBytes(32).toString("hex");
  const expira = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  getDb().prepare("INSERT INTO sessoes (token_hash, user_id, expira_em) VALUES (?, ?, ?)")
    .run(tokenHash(token), userId, expira);
  res.setHeader("Set-Cookie",
    `rua_sessao=${token}; HttpOnly; Path=/; Max-Age=${30 * 24 * 3600}; SameSite=Lax${process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`);
}

export function encerrarSessao(req: Request, res: Response) {
  const token = lerCookie(req, "rua_sessao");
  if (token) getDb().prepare("DELETE FROM sessoes WHERE token_hash = ?").run(tokenHash(token));
  res.setHeader("Set-Cookie", "rua_sessao=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
}

function lerCookie(req: Request, nome: string): string | null {
  const bruto = req.headers.cookie || "";
  for (const parte of bruto.split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === nome) return v.join("=");
  }
  return null;
}

export function usuarioDaRequisicao(req: Request): UsuarioSessao | null {
  const token = lerCookie(req, "rua_sessao");
  if (!token) return null;
  const row = getDb().prepare(
    `SELECT u.* FROM sessoes s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expira_em > datetime('now')`,
  ).get(tokenHash(token)) as any;
  return row ? linhaParaUsuario(row) : null;
}

const ultimoRegistro = new Map<string, number>();
export function exigirLogin(req: Request, res: Response, next: NextFunction) {
  const usuario = usuarioDaRequisicao(req);
  if (!usuario) return res.status(401).json({ error: "Faça login para continuar" });
  if (usuario.suspenso) return res.status(403).json({ error: "Conta suspensa por violação das diretrizes" });
  (req as any).usuario = usuario;
  const agora = Date.now();
  if (agora - (ultimoRegistro.get(usuario.id) || 0) > 60_000) {
    ultimoRegistro.set(usuario.id, agora);
    try { getDb().prepare("UPDATE users SET ultimo_acesso = datetime('now') WHERE id = ?").run(usuario.id); } catch {}
  }
  next();
}

export function exigirAdmin(req: Request, res: Response, next: NextFunction) {
  const usuario = (req as any).usuario as UsuarioSessao;
  if (!usuario?.isAdmin) return res.status(403).json({ error: "Apenas moderação" });
  next();
}

/** Rate limit simples em memória por IP+rota. */
const janelas = new Map<string, number[]>();
export function rateLimit(maximo: number, janelaMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const chave = `${req.ip}:${req.path}`;
    const agora = Date.now();
    const lista = (janelas.get(chave) || []).filter((t) => agora - t < janelaMs);
    if (lista.length >= maximo) return res.status(429).json({ error: "Muitas tentativas. Aguarde um pouco." });
    lista.push(agora);
    janelas.set(chave, lista);
    next();
  };
}
