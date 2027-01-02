/**
 * EXPLICAÇÃO DIDÁTICA — server/index.ts
 * O que é: Liga o servidor: segurança, cabeçalhos, rotas, backup após cada escrita, porta do Render.
 * ⛔ NÃO MEXER em segurança/backup sem testar tudo.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { restaurarDoTurso } from "./turso";
import { createServer } from "http";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "geolocation=(self), microphone=(self), camera=(self)");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  // CSP em modo relatório: mapeia violações sem quebrar Cesium/tiles/tradução.
  res.setHeader("Content-Security-Policy-Report-Only", "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://translate.google.com https://translate.googleapis.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https: wss:; worker-src 'self' blob:; frame-src https://www.google.com https://maps.google.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
  if (_req.path.startsWith("/api/")) res.setHeader("Cache-Control", "no-store");
  next();
});
const httpServer = createServer(app);
// Rate limit global por IP (segurança v3): generoso p/ uso real, barra abuso.
const ruaHits = new Map<string, { n: number; reset: number }>();
app.use("/api/", (req, res, next) => {
  const agora = Date.now(); const ip = req.ip || "desconhecido";
  const escrita = ["POST","PATCH","PUT","DELETE"].includes(req.method);
  const chave = `${ip}:${escrita ? "w" : "r"}`; const limite = escrita ? 240 : 1200;
  let h = ruaHits.get(chave);
  if (!h || agora > h.reset) { h = { n: 0, reset: agora + 60_000 }; ruaHits.set(chave, h); }
  if (ruaHits.size > 5000) ruaHits.forEach((v,k)=>{ if (agora > v.reset) ruaHits.delete(k); });
  res.setHeader("X-RateLimit-Limit", String(limite));
  res.setHeader("X-RateLimit-Remaining", String(Math.max(0, limite - ++h.n)));
  if (h.n > limite) return res.status(429).json({ message: "Muitas requisições, tente em instantes" });
  next();
});
// ANTI-502 (Jon 01/01): abrir a porta ANTES de restaurar o Turso/registrar rotas.
// Antes, listen() só vinha depois do restore: no acordar do Render free a porta
// ficava fechada e o gateway devolvia 502. Agora quem chega cedo vê a página
// "acordando" com recarregamento automático, nunca 502 nosso.
let pronto = false;
app.use((req, res, next) => {
  if (pronto) return next();
  if (req.path === "/api/health") return res.json({ ok: true, servico: "R.U.A.", acordando: true, hora: new Date().toISOString() });
  res.setHeader("Retry-After", "3");
  if (req.path.startsWith("/api/")) return res.status(503).json({ message: "R.U.A. acordando, tente de novo em instantes", acordando: true });
  return res.status(200).type("html").send(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="3"><title>R.U.A. — acordando</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#040b1a;color:#dff6ff;font-family:system-ui,sans-serif;text-align:center;padding:24px}h1{color:#22d3ee;letter-spacing:.15em}p{color:#9fc7dd}.ponto{display:inline-block;width:12px;height:12px;border-radius:50%;background:#f97316;animation:p 1s infinite alternate}@keyframes p{from{opacity:.3;transform:scale(.8)}to{opacity:1;transform:scale(1.2)}}</style></head><body><main><div class="ponto"></div><h1>R.U.A.</h1><p>Rede Urbana de Ação acordando…<br>esta página recarrega sozinha em segundos.</p></main></body></html>`);
});
process.on("unhandledRejection", (e) => console.error("[anti-502] rejeição não tratada (servidor segue):", e));
process.on("uncaughtException", (e) => console.error("[anti-502] exceção não tratada (servidor segue):", e));

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    limit: "30mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false, limit: "100kb" }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  if (["POST","PATCH","PUT","DELETE"].includes(req.method)) res.on("finish", () => { if (res.statusCode < 400) setTimeout(() => (globalThis as any).__ruaSalvar?.(), 500); });
  next();
});
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;

      log(logLine);
    }
  });

  next();
});

const port = parseInt(process.env.PORT || "5000", 10);
httpServer.listen({ port, host: "0.0.0.0" }, () => log(`serving on port ${port} (acordando)`));
(async () => {
  await restaurarDoTurso();
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = status >= 500 ? "Erro interno" : (err.message || "Erro");

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  pronto = true;
  log("R.U.A. pronto (boot completo)");
})().catch((e) => { console.error("[anti-502] falha no boot, liberando mesmo assim:", e); pronto = true; });
