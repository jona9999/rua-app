/**
 * EXPLICAÇÃO DIDÁTICA — server/storage.ts
 * O que é: Camada de acesso a dados legada.
 * ⚠️ CUIDADO: conferir uso antes de alterar.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { type Post, type InsertPost, type User, type InsertUser, type RankingEntry } from "@shared/schema";
import { randomUUID } from "crypto";
import { getDb } from "./db";
import { classifyGravity, getPoints } from "./gravity";

export interface Grupo {
  id: string;
  nome: string;
  descricao: string;
  emoji: string;
  cor: string;
  membros: number;
}

export interface SocialPost {
  id: string;
  autor: string;
  grupoId: string | null;
  grupoNome: string | null;
  grupoEmoji: string | null;
  grupoCor: string | null;
  conteudo: string;
  imagemUrl: string | null;
  likes: number;
  comentariosCount: number;
  createdAt: string;
}

export interface Comentario {
  id: string;
  postId: string;
  autor: string;
  texto: string;
  createdAt: string;
}

export type BotAlertKind = "weather" | "local" | "official" | "news";
export type BotAlertLevel = "critical" | "high" | "medium" | "low" | "normal";

export interface BotAlert {
  id: string;
  itemType: "bot";
  botId: string;
  kind: BotAlertKind;
  sourceType: string;
  sourceName: string;
  sourceUrl: string | null;
  title: string;
  message: string;
  level: BotAlertLevel;
  confidence: number;
  lat: number | null;
  lng: number | null;
  neighborhood: string | null;
  fingerprint: string;
  observedAt: string;
  createdAt: string;
  expiresAt: string | null;
}

export interface IStorage {
  getPosts(): Promise<Post[]>;
  getPostsByType(type: string): Promise<Post[]>;
  createPost(post: InsertPost): Promise<Post>;
  getRanking(): Promise<RankingEntry[]>;
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  // Social
  getGrupos(): Promise<Grupo[]>;
  getSocialPosts(grupoId?: string): Promise<SocialPost[]>;
  createSocialPost(autor: string, grupoId: string | null, conteudo: string, imagemUrl: string | null): Promise<SocialPost>;
  likeSocialPost(id: string): Promise<void>;
  getComentarios(postId: string): Promise<Comentario[]>;
  createComentario(postId: string, autor: string, texto: string): Promise<Comentario>;
  getBotAlerts(limit?: number): Promise<BotAlert[]>;
  createBotAlert(alert: Omit<BotAlert, "id" | "itemType" | "createdAt">): Promise<BotAlert | null>;
}

function rowToPost(row: any): Post {
  return {
    id: row.id,
    author: row.author,
    type: row.type,
    title: row.title,
    description: row.description,
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    price: row.price ?? null,
    category: row.category ?? null,
    gravity: row.gravity ?? "normal",
    neighborhood: row.neighborhood ?? null,
    createdAt: new Date(row.created_at),
  };
}

function cleanBotText(value: unknown) {
  return String(value ?? "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;nbsp;|&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

const GRUPOS_SEED: Omit<Grupo, "membros">[] = [
  { id: "g-infra", nome: "Infraestrutura", descricao: "Estradas, pontes, calçadas e obras públicas da cidade", emoji: "🏗️", cor: "#f97316" },
  { id: "g-defesa", nome: "Defesa Civil", descricao: "Alertas, prevenção e resposta a desastres naturais", emoji: "🛡️", cor: "#ef4444" },
  { id: "g-animais", nome: "Proteção Animal", descricao: "Bem-estar, adoção e denúncias de maus-tratos", emoji: "🐾", cor: "#a78bfa" },
  { id: "g-saude", nome: "Saúde Pública", descricao: "UBS, medicamentos, campanhas e saúde da comunidade", emoji: "🏥", cor: "#10b981" },
  { id: "g-mulher", nome: "Delegacia da Mulher", descricao: "Direitos, proteção e apoio a mulheres em situação de risco", emoji: "💜", cor: "#ec4899" },
  { id: "g-seguranca", nome: "Segurança & Furtos", descricao: "Prevenção, alertas de roubo e segurança pública", emoji: "🔒", cor: "#3b82f6" },
  { id: "g-desastres", nome: "Desastres Naturais", descricao: "Enchentes, seca, temporais e fenômenos climáticos", emoji: "🌊", cor: "#0ea5e9" },
  { id: "g-transito", nome: "Mobilidade Urbana", descricao: "Acidentes, obras, trânsito e transporte público", emoji: "🚦", cor: "#eab308" },
  { id: "g-ambiente", nome: "Meio Ambiente", descricao: "Caatinga, desmatamento, poluição e preservação", emoji: "🌿", cor: "#22c55e" },
  { id: "g-jovens", nome: "Juventude & Futuro", descricao: "Educação, esporte, cultura e oportunidades para jovens", emoji: "⚡", cor: "#6366f1" },
];

const SOCIAL_SEED = [
  {
    id: "sp-1", autor: "Exemplo R.U.A. (simulação)", grupoId: "g-defesa",
    conteudo: "[EXEMPLO] Alerta simulado: rio com nível elevado está com nível elevado após as chuvas desta semana. Famílias da Beira Rio, fiquem atentas e mantenham contato com a vizinhança. Em caso de emergência, ligue 199.",
    imagemUrl: null, likes: 34,
    created_at: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
  },
  {
    id: "sp-2", autor: "Maria das Flores", grupoId: "g-animais",
    conteudo: "Encontrei esse cachorrinho perdido na Rua do Açude, está bem assustado mas saudável. Alguém reconhece? 🐕 Por favor compartilhe! Estou cuidando dele até achar o dono.",
    imagemUrl: "https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=600&q=80",
    likes: 58, created_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
  },
  {
    id: "sp-3", autor: "José Pedreiro", grupoId: "g-infra",
    conteudo: "Finalmente! A prefeitura começou a tapar os buracos da Av. Principal hoje de manhã. Serviço bem feito dessa vez 👏 Quem viu a notícia?",
    imagemUrl: null, likes: 21,
    created_at: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
  },
  {
    id: "sp-4", autor: "Agente de Saúde Ana", grupoId: "g-saude",
    conteudo: "📢 CAMPANHA DE VACINAÇÃO sábado das 8h às 12h na UBS Central de Souto Soares. Vacinas disponíveis: Influenza, Febre Amarela e Covid. Leve cartão de vacinação! Compartilhe com sua família 💉",
    imagemUrl: null, likes: 87,
    created_at: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
  },
  {
    id: "sp-5", autor: "Coletivo Mulheres Fortes", grupoId: "g-mulher",
    conteudo: "💜 Amanhã, 18h no CRAS: Roda de conversa sobre direitos da mulher e Lei Maria da Penha. Entrada gratuita, todas são bem-vindas. Tragam amigas, vizinhas, filhas. A força está na união! 🙋‍♀️",
    imagemUrl: null, likes: 63,
    created_at: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
  },
  {
    id: "sp-6", autor: "Pedro Ambientalista", grupoId: "g-ambiente",
    conteudo: "Mutirão de limpeza da Caatinga no domingo! Vamos retirar lixo jogado na estrada vicinal km 12. Encontro às 7h na praça central. Leve luvas, chapéu e água. A Caatinga agradece! 🌵",
    imagemUrl: "https://images.unsplash.com/photo-1518173946687-a4c8892bbd9f?w=600&q=80",
    likes: 42, created_at: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
  },
];

export class SqliteStorage implements IStorage {
  constructor() {
    this.seedIfEmpty();
    this.seedSocialIfEmpty();
  }

  private seedIfEmpty() {
    const db = getDb();
    const count = (db.prepare("SELECT COUNT(*) as c FROM posts").get() as any).c;
    if (count === 0) {
    const seedData = [
      {
        id: randomUUID(), author: "Maria Silva", type: "denuncia",
        title: "Buraco enorme na Rua das Flores",
        description: "Há um buraco muito grande na Rua das Flores próximo ao número 142 que está causando acidentes. Já houve 2 quedas de moto esta semana.",
        lat: -8.6207, lng: -36.2933, price: null, category: "buraco", gravity: "alta", neighborhood: "Centro",
        createdAt: new Date(Date.now() - 2 * 3600 * 1000),
      },
      {
        id: randomUUID(), author: "Ana Costa", type: "denuncia",
        title: "Poste sem luz há 3 semanas",
        description: "O poste na esquina da Av. Brasil com Rua do Açude está sem funcionar há 3 semanas. À noite fica muito perigoso por falta de iluminação.",
        lat: -8.622, lng: -36.291, price: null, category: "iluminação", gravity: "alta", neighborhood: "Vila Nova",
        createdAt: new Date(Date.now() - 24 * 3600 * 1000),
      },
      {
        id: randomUUID(), author: "Carla Mendes", type: "denuncia",
        title: "Esgoto aberto próximo à escola — urgente",
        description: "Esgoto a céu aberto na Rua São João, bem na frente da Escola Municipal. Cheiro forte e risco de contaminação para as crianças. Situação grave.",
        lat: -8.619, lng: -36.294, price: null, category: "saneamento", gravity: "critica", neighborhood: "Centro",
        createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000),
      },
      {
        id: randomUUID(), author: "Roberto Lima", type: "denuncia",
        title: "Ponto de tráfico na Rua do Açude",
        description: "Há movimentação suspeita de tráfico de drogas na Rua do Açude todos os dias a partir das 18h. Moradores com medo de sair de casa.",
        lat: -8.621, lng: -36.292, price: null, category: "segurança", gravity: "critica", neighborhood: "Bairro Novo",
        createdAt: new Date(Date.now() - 6 * 3600 * 1000),
      },
      {
        id: randomUUID(), author: "Fernanda Souza", type: "denuncia",
        title: "Rio Ipojuca com nível alto — risco de enchente",
        description: "Após as fortes chuvas, o rio Ipojuca está com nível muito alto. Famílias próximas às margens estão em risco de alagamento. Defesa Civil já foi acionada.",
        lat: -8.617, lng: -36.297, price: null, category: "enchente", gravity: "critica", neighborhood: "Beira Rio",
        createdAt: new Date(Date.now() - 1 * 3600 * 1000),
      },
    ];

    const ins = db.prepare(`
      INSERT INTO posts (id, author, type, title, description, lat, lng, price, category, gravity, neighborhood, created_at)
      VALUES (@id, @author, @type, @title, @description, @lat, @lng, @price, @category, @gravity, @neighborhood, @created_at)
    `);
    const insU = db.prepare(`INSERT OR IGNORE INTO usuarios (nome, pontos, post_count) VALUES (@nome, @pontos, @post_count)`);
    for (const p of seedData) {
      ins.run({ ...p, lat: p.lat ?? null, lng: p.lng ?? null, price: p.price ?? null, category: p.category ?? null, neighborhood: p.neighborhood ?? null, created_at: p.createdAt.toISOString() });
      insU.run({ nome: p.author, pontos: getPoints(p.type, p.gravity ?? "normal"), post_count: 1 });
    }
    }

    // Registros de referência para demonstrar o monitoramento de outra cidade.
    // São dados de demonstração e não representam ocorrências confirmadas.
    const soutoSoaresReference = [
      {
        id: "ref-souto-soares-01",
        author: "RUA · Dados de referência",
        type: "informacao",
        title: "Monitoramento de pavimentação — Souto Soares",
        description: "Ponto de referência para acompanhamento de pavimentação e conservação viária na área urbana de Souto Soares, Bahia. Validar a situação com o órgão municipal responsável.",
        lat: -11.9856, lng: -41.6347, category: "infraestrutura", gravity: "normal", neighborhood: "Centro · Souto Soares",
      },
      {
        id: "ref-souto-soares-02",
        author: "RUA · Dados de referência",
        type: "informacao",
        title: "Acesso rodoviário — Souto Soares",
        description: "Localização de referência para acompanhar condições de acesso, sinalização e segurança viária nas entradas do município de Souto Soares, BA.",
        lat: -11.9795, lng: -41.6412, category: "trânsito", gravity: "normal", neighborhood: "Acesso municipal · Souto Soares",
      },
      {
        id: "ref-souto-soares-03",
        author: "RUA · Dados de referência",
        type: "informacao",
        title: "Drenagem urbana — Souto Soares",
        description: "Ponto de referência para monitorar drenagem, escoamento de chuva e possíveis áreas de acúmulo de água em Souto Soares, Bahia.",
        lat: -11.9889, lng: -41.6308, category: "saneamento", gravity: "normal", neighborhood: "Área urbana · Souto Soares",
      },
      {
        id: "ref-souto-soares-04",
        author: "RUA · Dados de referência",
        type: "informacao",
        title: "Iluminação pública — Souto Soares",
        description: "Ponto de referência para registro de manutenção e acompanhamento da iluminação pública em Souto Soares, BA.",
        lat: -11.9818, lng: -41.6375, category: "iluminação", gravity: "normal", neighborhood: "Centro · Souto Soares",
      },
    ];
    const insertReference = db.prepare(`
      INSERT OR IGNORE INTO posts
      (id, author, type, title, description, lat, lng, price, category, gravity, neighborhood, created_at)
      VALUES (@id, @author, @type, @title, @description, @lat, @lng, NULL, @category, @gravity, @neighborhood, @created_at)
    `);
    for (const p of soutoSoaresReference) {
      insertReference.run({ ...p, created_at: new Date().toISOString() });
    }
  }

  private seedSocialIfEmpty() {
    const db = getDb();
    const gc = (db.prepare("SELECT COUNT(*) as c FROM grupos").get() as any).c;
    if (gc === 0) {
      const insG = db.prepare(`INSERT OR IGNORE INTO grupos (id, nome, descricao, emoji, cor, membros) VALUES (@id, @nome, @descricao, @emoji, @cor, @membros)`);
      for (const g of GRUPOS_SEED) {
        insG.run({ ...g, membros: Math.floor(Math.random() * 200) + 20 });
      }
    }
    const sc = (db.prepare("SELECT COUNT(*) as c FROM social_posts").get() as any).c;
    if (sc === 0) {
      const insS = db.prepare(`INSERT OR IGNORE INTO social_posts (id, autor, grupo_id, conteudo, imagem_url, likes, created_at) VALUES (@id, @autor, @grupo_id, @conteudo, @imagem_url, @likes, @created_at)`);
      for (const s of SOCIAL_SEED) {
        insS.run({ id: s.id, autor: s.autor, grupo_id: s.grupoId, conteudo: s.conteudo, imagem_url: s.imagemUrl ?? null, likes: s.likes, created_at: s.created_at });
      }
      // Add some comments
      const insC = db.prepare(`INSERT OR IGNORE INTO social_comentarios (id, post_id, autor, texto, created_at) VALUES (@id, @post_id, @autor, @texto, @created_at)`);
      insC.run({ id: "c-1", post_id: "sp-1", autor: "João Pescador", texto: "Obrigado pelo aviso! Já avisamos os vizinhos da beira do rio.", created_at: new Date(Date.now() - 3500000).toISOString() });
      insC.run({ id: "c-2", post_id: "sp-1", autor: "Exemplo R.U.A. (simulação)", texto: "Equipes de monitoramento já estão no local. Mantenham contato.", created_at: new Date(Date.now() - 3000000).toISOString() });
      insC.run({ id: "c-3", post_id: "sp-2", autor: "Ana Veterinária", texto: "Eu cuido dele! Levo pra vacinar amanhã. Entre em contato 😊", created_at: new Date(Date.now() - 2000000).toISOString() });
      insC.run({ id: "c-4", post_id: "sp-4", autor: "Dona Lurdes", texto: "Fui vacinar hoje! Filas rápidas, equipe bem atenciosa 👍", created_at: new Date(Date.now() - 1000000).toISOString() });
    }
  }

  async getPosts(): Promise<Post[]> {
    const db = getDb();
    return db.prepare("SELECT * FROM posts ORDER BY created_at DESC").all().map(rowToPost);
  }

  async getPostsByType(type: string): Promise<Post[]> {
    const db = getDb();
    return db.prepare("SELECT * FROM posts WHERE type = ? ORDER BY created_at DESC").all(type).map(rowToPost);
  }

  async createPost(insertPost: InsertPost): Promise<Post> {
    const db = getDb();
    const id = randomUUID();
    const gravity = classifyGravity(insertPost.type, insertPost.description);
    const now = new Date();
    db.prepare(`INSERT INTO posts (id, author, type, title, description, lat, lng, price, category, gravity, neighborhood, created_at) VALUES (@id, @author, @type, @title, @description, @lat, @lng, @price, @category, @gravity, @neighborhood, @created_at)`).run({
      id, author: insertPost.author, type: insertPost.type, title: insertPost.title,
      description: insertPost.description, lat: insertPost.lat ?? null, lng: insertPost.lng ?? null,
      price: insertPost.price ?? null, category: insertPost.category ?? null, gravity,
      neighborhood: (insertPost as any).neighborhood ?? null, created_at: now.toISOString(),
    });
    const pts = getPoints(insertPost.type, gravity);
    db.prepare(`INSERT INTO usuarios (nome, pontos, post_count) VALUES (@nome, @pts, 1) ON CONFLICT(nome) DO UPDATE SET pontos = pontos + @pts, post_count = post_count + 1`).run({ nome: insertPost.author, pts });
    return { id, author: insertPost.author, type: insertPost.type, title: insertPost.title, description: insertPost.description, lat: insertPost.lat ?? null, lng: insertPost.lng ?? null, price: insertPost.price ?? null, category: insertPost.category ?? null, gravity, neighborhood: (insertPost as any).neighborhood ?? null, createdAt: now };
  }

  async getRanking(): Promise<RankingEntry[]> {
    const db = getDb();
    return (db.prepare("SELECT nome, pontos, post_count FROM usuarios ORDER BY pontos DESC LIMIT 10").all() as any[]).map((r) => ({ author: r.nome, points: r.pontos, postCount: r.post_count }));
  }

  async getUser(id: string): Promise<User | undefined> {
    const db = getDb();
    return (db.prepare("SELECT * FROM users WHERE id = ?").get(id) as any) ?? undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const db = getDb();
    return (db.prepare("SELECT * FROM users WHERE username = ?").get(username) as any) ?? undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const db = getDb();
    const id = randomUUID();
    db.prepare("INSERT INTO users (id, username, password) VALUES (?, ?, ?)").run(id, insertUser.username, insertUser.password);
    return { id, username: insertUser.username, password: insertUser.password, socialProvider: null, points: 0 };
  }

  async getGrupos(): Promise<Grupo[]> {
    const db = getDb();
    return (db.prepare("SELECT * FROM grupos ORDER BY membros DESC").all() as any[]).map((r) => ({
      id: r.id, nome: r.nome, descricao: r.descricao, emoji: r.emoji, cor: r.cor, membros: r.membros,
    }));
  }

  async getSocialPosts(grupoId?: string): Promise<SocialPost[]> {
    const db = getDb();
    const rows = grupoId
      ? db.prepare("SELECT sp.*, g.nome as g_nome, g.emoji as g_emoji, g.cor as g_cor, (SELECT COUNT(*) FROM social_comentarios WHERE post_id = sp.id) as com_count FROM social_posts sp LEFT JOIN grupos g ON sp.grupo_id = g.id WHERE sp.grupo_id = ? ORDER BY sp.created_at DESC").all(grupoId)
      : db.prepare("SELECT sp.*, g.nome as g_nome, g.emoji as g_emoji, g.cor as g_cor, (SELECT COUNT(*) FROM social_comentarios WHERE post_id = sp.id) as com_count FROM social_posts sp LEFT JOIN grupos g ON sp.grupo_id = g.id ORDER BY sp.created_at DESC").all();
    return (rows as any[]).map((r) => ({
      id: r.id, autor: r.autor, grupoId: r.grupo_id, grupoNome: r.g_nome, grupoEmoji: r.g_emoji, grupoCor: r.g_cor,
      conteudo: r.conteudo, imagemUrl: r.imagem_url, likes: r.likes, comentariosCount: r.com_count, createdAt: r.created_at,
    }));
  }

  async createSocialPost(autor: string, grupoId: string | null, conteudo: string, imagemUrl: string | null): Promise<SocialPost> {
    const db = getDb();
    const id = randomUUID();
    const now = new Date().toISOString();
    db.prepare("INSERT INTO social_posts (id, autor, grupo_id, conteudo, imagem_url, likes, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)").run(id, autor, grupoId, conteudo, imagemUrl, now);
    if (grupoId) db.prepare("UPDATE grupos SET membros = membros + 1 WHERE id = ?").run(grupoId);
    const g = grupoId ? (db.prepare("SELECT * FROM grupos WHERE id = ?").get(grupoId) as any) : null;
    return { id, autor, grupoId, grupoNome: g?.nome ?? null, grupoEmoji: g?.emoji ?? null, grupoCor: g?.cor ?? null, conteudo, imagemUrl, likes: 0, comentariosCount: 0, createdAt: now };
  }

  async likeSocialPost(id: string): Promise<void> {
    getDb().prepare("UPDATE social_posts SET likes = likes + 1 WHERE id = ?").run(id);
  }

  async getComentarios(postId: string): Promise<Comentario[]> {
    const db = getDb();
    return (db.prepare("SELECT * FROM social_comentarios WHERE post_id = ? ORDER BY created_at ASC").all(postId) as any[]).map((r) => ({
      id: r.id, postId: r.post_id, autor: r.autor, texto: r.texto, createdAt: r.created_at,
    }));
  }

  async createComentario(postId: string, autor: string, texto: string): Promise<Comentario> {
    const db = getDb();
    const id = randomUUID();
    const now = new Date().toISOString();
    db.prepare("INSERT INTO social_comentarios (id, post_id, autor, texto, created_at) VALUES (?, ?, ?, ?, ?)").run(id, postId, autor, texto, now);
    return { id, postId, autor, texto, createdAt: now };
  }

  async getBotAlerts(limit = 40): Promise<BotAlert[]> {
    const rows = getDb().prepare("SELECT * FROM bot_alerts ORDER BY created_at DESC LIMIT ?").all(Math.min(Math.max(limit, 1), 100)) as any[];
    return rows.filter((r) => !(["news", "official"].includes(r.kind) && /<a\s+href=/i.test(r.message ?? ""))).map((r) => ({
      id: r.id,
      itemType: "bot" as const,
      botId: r.bot_id,
      kind: r.kind as BotAlertKind,
      sourceType: r.source_type,
      sourceName: r.source_name,
      sourceUrl: r.source_url ?? null,
      title: cleanBotText(r.title),
      message: cleanBotText(r.message),
      level: r.level as BotAlertLevel,
      confidence: Number(r.confidence ?? 0),
      lat: r.lat ?? null,
      lng: r.lng ?? null,
      neighborhood: r.neighborhood ?? null,
      fingerprint: r.fingerprint,
      observedAt: r.observed_at,
      createdAt: r.created_at,
      expiresAt: r.expires_at ?? null,
    }));
  }

  async createBotAlert(alert: Omit<BotAlert, "id" | "itemType" | "createdAt">): Promise<BotAlert | null> {
    const db = getDb();
    const existing = db.prepare("SELECT id FROM bot_alerts WHERE fingerprint = ?").get(alert.fingerprint);
    if (existing) return null;

    const id = randomUUID();
    const createdAt = new Date().toISOString();
    db.prepare(`
      INSERT INTO bot_alerts
      (id, bot_id, kind, source_type, source_name, source_url, title, message, level, confidence, lat, lng, neighborhood, fingerprint, observed_at, created_at, expires_at)
      VALUES (@id, @bot_id, @kind, @source_type, @source_name, @source_url, @title, @message, @level, @confidence, @lat, @lng, @neighborhood, @fingerprint, @observed_at, @created_at, @expires_at)
    `).run({
      id,
      bot_id: alert.botId,
      kind: alert.kind,
      source_type: alert.sourceType,
      source_name: alert.sourceName,
      source_url: alert.sourceUrl,
      title: alert.title,
      message: alert.message,
      level: alert.level,
      confidence: alert.confidence,
      lat: alert.lat,
      lng: alert.lng,
      neighborhood: alert.neighborhood,
      fingerprint: alert.fingerprint,
      observed_at: alert.observedAt,
      created_at: createdAt,
      expires_at: alert.expiresAt,
    });

    return { id, itemType: "bot", createdAt, ...alert };
  }
}

export const storage = new SqliteStorage();
