/**
 * EXPLICAÇÃO DIDÁTICA — server/routes.ts
 * O que é: Rotas principais da API: feed, posts, clima, desastres, agro, denúncias, órgãos.
 * ⚠️ CUIDADO: rota sensível exige login no servidor.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import type { Express } from "express";
import type { Server } from "http";
import { Server as SocketIOServer } from "socket.io";
import { storage } from "./storage";
import { insertPostSchema } from "@shared/schema";
import { DEFAULT_WEATHER_LOCATION, fetchWeather, type AlertLevel, type WeatherData } from "./weather";
import { log } from "./index";
import { publishLocalBotAlert, publishWeatherBotAlert, startBots } from "./bots";
import type { BotAlertLevel } from "./storage";
import { fetchEnsoState } from "./enso";
import { fetchGlobalWeather, type GlobalWeatherGrid } from "./global-weather";
import { fetchGlobalHazards, type GlobalHazards } from "./global-hazards";
import { fetchGlobalVulnerabilities } from "./global-vulnerabilities";
import { fetchClimateOutlook } from "./climate-outlook";
import { fetchMarine } from "./marine";
import { fetchAgroClima } from "./agro";
import { atualizarMundo, iniciarAgenteMundo, mundoFeedItems, buscarMundoRag, MUNDO_SAAS } from "./mundo";
import { registerSocialRoutes } from "./social-routes";
import { registerOportunidades } from "./oportunidades";
import { obterConexao, salvarConexao, aceitarConexao, revogarConexao, sincronizarFila, listarFila, entregaParaMuse } from "./muse-sync";
import { exigirLogin } from "./auth";
import { getDb } from "./db";

let io: SocketIOServer;
let lastWeather: WeatherData | null = null;

export function getIO() { return io; }

const WEATHER_POLL_MS = 30 * 60 * 1000;
const roadContextCache = new Map<string, { expiresAt: number; data: unknown }>();

function highwayLabel(value?: string) {
  const labels: Record<string, string> = {
    motorway: "rodovia expressa",
    trunk: "rodovia principal",
    primary: "via principal",
    secondary: "via secundária",
    tertiary: "via local",
    residential: "rua residencial",
    service: "via de serviço",
    track: "estrada de terra",
    unclassified: "via não classificada",
  };
  return labels[value ?? ""] ?? "via mapeada";
}

function surfaceLabel(value?: string) {
  const labels: Record<string, string> = {
    asphalt: "asfalto",
    paved: "pavimentada",
    cobblestone: "paralelepípedo",
    concrete: "concreto",
    gravel: "cascalho",
    dirt: "terra",
    unpaved: "não pavimentada",
  };
  return labels[value ?? ""] ?? "superfície não informada";
}

async function pollWeather() {
  try {
    const data = await fetchWeather(DEFAULT_WEATHER_LOCATION);
    lastWeather = data;
    if (data.alertLevel === "critico" || data.alertLevel === "alto") {
      io.emit("alerta_clima", data);
      log(`🚨 Alerta climático emitido: ${data.alertTitle}`, "weather");
    } else {
      io.emit("clima_update", data);
    }
    io.emit("analise_sinais", {
      kind: "clima",
      source: "Open-Meteo",
      level: data.alertLevel,
      updatedAt: data.updatedAt,
    });
    await publishWeatherBotAlert(io, data);
  } catch (err: any) {
    log(`⚠️ Falha ao buscar clima: ${err.message}`, "weather");
  }
}

function forecastFeedLevel(level: AlertLevel): BotAlertLevel {
  if (level === "critico") return "critical";
  if (level === "alto") return "high";
  if (level === "medio") return "medium";
  if (level === "baixo") return "low";
  return "normal";
}

function weatherForecastFeedItems(weather: WeatherData | null) {
  if (!weather || weather.source !== "Open-Meteo") return [];
  return weather.forecast.map((day) => {
    const dateLabel = new Date(`${day.date}T12:00:00`).toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      timeZone: "America/Bahia",
    });
    const maximum = day.temperatureMax == null ? "" : ` Temperatura prevista: ${day.temperatureMin != null ? day.temperatureMin.toFixed(1)+"°C a " : "máxima "}${day.temperatureMax.toFixed(1)}°C${day.windMax != null ? `, vento até ${day.windMax.toFixed(0)} km/h` : ""}.`;
    const heatNote = day.heatSignal
      ? " Sinal heurístico de calor elevado (máxima prevista de pelo menos 37°C); não é classificação oficial de onda de calor."
      : "";
    const id = `forecast-${weather.latitude}-${weather.longitude}-${day.date}`;
    return {
      id,
      itemType: "bot" as const,
      botId: "rua-previsao",
      kind: "weather" as const,
      sourceType: "weather_forecast_72h",
      sourceName: `${weather.source} · previsão meteorológica`,
      sourceUrl: "https://open-meteo.com/",
      title: `Previsão · ${dateLabel} · ${weather.locationName}`,
      message: `${day.description}.${maximum} Probabilidade de precipitação: ${day.precipitationProbability}%; acumulado previsto: ${day.precipitationSum.toFixed(1)}mm.${heatNote} Indicação automatizada, não é alerta oficial nem previsão de El Niño. Consulte a Defesa Civil para orientações oficiais.`,
      level: forecastFeedLevel(day.alertLevel),
      confidence: 100,
      lat: weather.latitude,
      lng: weather.longitude,
      neighborhood: weather.locationName,
      fingerprint: id,
      observedAt: weather.updatedAt,
      createdAt: weather.updatedAt,
      expiresAt: new Date(`${day.date}T23:59:59-03:00`).toISOString(),
    };
  });
}

function globalHeatForecastFeedItems(grid: GlobalWeatherGrid | null) {
  if (!grid?.points.length) return [];
  const forecastDays = grid.points[0].forecast.slice(1, 4);
  return forecastDays.flatMap((day, dayIndex) => {
    const date = day.date;
    const forecastIndex = dayIndex + 1;
    const hottest = grid.points.reduce<typeof grid.points[number] | null>((highest, point) => {
      const value = point.forecast[forecastIndex]?.apparentMaxC;
      return Number.isFinite(value) && (!highest || value > highest.forecast[forecastIndex]?.apparentMaxC) ? point : highest;
    }, null);
    if (!hottest) return [];
    const apparentMax = hottest.forecast[forecastIndex].apparentMaxC;
    if (apparentMax < 34) return [];
    const level: BotAlertLevel = apparentMax >= 42 ? "high" : apparentMax >= 38 ? "medium" : "low";
    const dateLabel = new Date(`${date}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", timeZone: "UTC" });
    const id = `global-heat-${date}`;
    return [{
      id,
      itemType: "bot" as const,
      botId: "rua-previsao-global",
      kind: "weather" as const,
      sourceType: "gfs_apparent_temperature_72h",
      sourceName: "NOAA GFS via Open-Meteo · grade global",
      sourceUrl: grid.sourceUrl,
      title: `Foco de calor aparente · ${dateLabel}`,
      message: `Maior máxima aparente da grade: ${apparentMax.toFixed(1)}°C em ${Math.abs(hottest.latitude).toFixed(1)}°${hottest.latitude < 0 ? "S" : "N"}, ${Math.abs(hottest.longitude).toFixed(1)}°${hottest.longitude < 0 ? "W" : "E"}. Previsão do modelo, não observação por satélite nem alerta oficial de onda de calor. Em calor intenso, proteja bebês, idosos e pessoas cardiopatas; sintomas graves: SAMU 192. Consulte Defesa Civil 199.`,
      level,
      confidence: 100,
      lat: hottest.latitude,
      lng: hottest.longitude,
      neighborhood: `${hottest.latitude.toFixed(1)}°, ${hottest.longitude.toFixed(1)}°`,
      fingerprint: id,
      observedAt: hottest.observedAt,
      createdAt: grid.updatedAt,
      expiresAt: new Date(`${date}T23:59:59Z`).toISOString(),
    }];
  });
}

function globalHazardFeedItems(hazards: GlobalHazards | null) {
  if (!hazards) return [];
  return hazards.events
    .filter((event) => event.kind === "cyclone" || event.alertLevel === "Red" || event.alertLevel === "Orange")
    .slice(0, 40)
    .map((event) => ({
      id: `hazard-${event.id}`,
      itemType: "bot" as const,
      botId: "rua-alerta-global",
      kind: "official" as const,
      sourceType: `global_event_${event.kind}`,
      sourceName: event.source,
      sourceUrl: event.sourceUrl,
      title: event.name,
      message: `${event.description}${event.severityText ? ` · ${event.severityText}` : ""}. Posição: ${event.latitude.toFixed(2)}°, ${event.longitude.toFixed(2)}°. Informação oficial observada; acompanhe o boletim da fonte para trajetória e área de impacto.`,
      level: event.alertLevel === "Red" ? "critical" as const : event.alertLevel === "Orange" ? "high" as const : "normal" as const,
      confidence: 100,
      lat: event.latitude,
      lng: event.longitude,
      neighborhood: event.country ?? "Região monitorada",
      fingerprint: `hazard:${event.id}`,
      observedAt: event.observedAt,
      createdAt: hazards.updatedAt,
      expiresAt: null,
    }));
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  io = new SocketIOServer(httpServer, { path: "/socket.io" });

  io.on("connection", (socket) => {
    log(`Cliente conectado via Socket.IO: ${socket.id}`, "ws");
    if (lastWeather) socket.emit("clima_update", lastWeather);
    socket.on("disconnect", () => log(`Cliente desconectado: ${socket.id}`, "ws"));
  });

  pollWeather();
  setInterval(pollWeather, WEATHER_POLL_MS);
  startBots(io);
  iniciarAgenteMundo((evento, dados) => io.emit(evento, dados)); // Agente Mundo: ciclo 5min, empurra feed/globo (Jon 02/01)

  app.get("/api/enso", async (_req, res) => {
    try {
      res.setHeader("Cache-Control", "public, max-age=21600");
      res.json(await fetchEnsoState());
    } catch {
      res.status(503).json({ error: "Índice ENSO do NOAA temporariamente indisponível" });
    }
  });

  app.get("/api/agro-clima", exigirLogin, async (req, res) => {
    const lat = Number(req.query.lat), lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return res.status(400).json({ error: "Coordenadas inválidas" });
    try { res.json(await fetchAgroClima(lat, lng)); } catch { res.status(503).json({ error: "Clima do Agro temporariamente indisponível" }); }
  });

  app.get("/api/marine", async (_req, res) => {
    try {
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.json(await fetchMarine());
    } catch {
      res.status(503).json({ error: "Camada marinha temporariamente indisponível" });
    }
  });

  app.get("/api/global-weather", async (_req, res) => {
    try {
      res.setHeader("Cache-Control", "public, max-age=21600");
      res.json(await fetchGlobalWeather());
    } catch {
      res.status(503).json({ error: "Grade global do NOAA GFS temporariamente indisponível" });
    }
  });

  app.get("/api/climate-outlook", async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return res.status(400).json({ error: "Coordenadas da projeção climática inválidas" });
    }
    const name = typeof req.query.name === "string" ? req.query.name.slice(0, 100) : `${lat.toFixed(1)}, ${lng.toFixed(1)}`;
    try {
      res.setHeader("Cache-Control", "public, max-age=21600");
      res.json(await fetchClimateOutlook({ lat, lng, name }));
    } catch (error) {
      log(`Falha ao carregar projeção climática de 30 dias: ${(error as Error).message}`, "weather");
      res.status(503).json({ error: "Projeção climática de 30 dias temporariamente indisponível" });
    }
  });

  app.get("/api/global-hazards", async (_req, res) => {
    try {
      res.setHeader("Cache-Control", "public, max-age=300");
      res.json(await fetchGlobalHazards());
    } catch {
      res.status(503).json({ error: "Fontes globais de eventos temporariamente indisponíveis" });
    }
  });

  app.get("/api/global-vulnerabilities", async (_req, res) => {
    try {
      res.setHeader("Cache-Control", "public, max-age=21600");
      res.json(await fetchGlobalVulnerabilities());
    } catch {
      res.status(503).json({ error: "Indicadores globais do Banco Mundial temporariamente indisponíveis" });
    }
  });

  // ── Agente Mundo + RAG + serviço (SaaS interno) — Jon 02/01 ──
  app.get("/api/mundo", async (_req, res) => {
    try { res.setHeader("Cache-Control", "public, max-age=120"); res.json(await atualizarMundo()); }
    catch { res.status(503).json({ error: "Agente Mundo temporariamente indisponível" }); }
  });
  app.get("/api/mundo/status", async (_req, res) => {
    try { const d = await atualizarMundo(); res.json({ atualizadoEm: d.atualizadoEm, proximoCicloEm: d.proximoCicloEm, cicloMinutos: d.cicloMinutos, agente: d.agente, contagens: d.contagens, fontes: d.fontes }); }
    catch { res.status(503).json({ error: "Agente Mundo temporariamente indisponível" }); }
  });
  app.get("/api/mundo/eventos", async (req, res) => {
    try {
      const d = await atualizarMundo();
      const categoria = typeof req.query.categoria === "string" ? req.query.categoria : "";
      const nivel = typeof req.query.nivel === "string" ? req.query.nivel : "";
      const limite = Math.min(200, Math.max(1, Number(req.query.limite) || 50));
      const eventos = d.eventos.filter((e) => (!categoria || e.categoria === categoria) && (!nivel || e.nivel === nivel)).slice(0, limite);
      res.json({ atualizadoEm: d.atualizadoEm, total: eventos.length, eventos });
    } catch { res.status(503).json({ error: "Agente Mundo temporariamente indisponível" }); }
  });
  app.post("/api/mundo/rag", exigirLogin, async (req, res) => {
    await atualizarMundo().catch(() => null);
    res.json({ resultados: buscarMundoRag(String((req as any).body?.pergunta ?? "")), aviso: "Citações dos acontecimentos atuais com fonte e hora; notícia não é alerta oficial." });
  });
  app.get("/api/mundo/saas", (_req, res) => res.json(MUNDO_SAAS));

  // ── Sincronização R.U.A. → Muse da pessoa (Jon 02/01) ──
  // Aceite/opt-in no app; fila de alertas reais; o Muse da pessoa busca com
  // token e entrega no canal escolhido. Sem aceite/API, nada é fingido.
  app.get("/api/muse-sync", exigirLogin, (req, res) => res.json({ conexao: obterConexao((req as any).usuario.username), fila: listarFila((req as any).usuario.username) }));
  app.post("/api/muse-sync", exigirLogin, (req, res) => res.json({ conexao: salvarConexao((req as any).usuario.username, req.body) }));
  app.post("/api/muse-sync/aceitar", exigirLogin, async (req, res) => {
    const r = aceitarConexao((req as any).usuario.username);
    const sync = await sincronizarFila((req as any).usuario.username).catch(() => ({ novos: 0 }));
    res.json({ ...r, novosNaFila: sync.novos, fila: listarFila((req as any).usuario.username) });
  });
  app.post("/api/muse-sync/revogar", exigirLogin, (req, res) => res.json({ conexao: revogarConexao((req as any).usuario.username) }));
  app.post("/api/muse-sync/sincronizar", exigirLogin, async (req, res) => {
    const sync = await sincronizarFila((req as any).usuario.username).catch(() => null);
    if (!sync) return res.status(503).json({ error: "Fontes do mundo temporariamente indisponíveis" });
    res.json({ ...sync, fila: listarFila((req as any).usuario.username) });
  });
  app.get("/api/muse-sync/entrega", (req, res) => {
    const token = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
    const entrega = entregaParaMuse(token);
    if (!entrega) return res.status(401).json({ error: "Token de sincronização inválido ou conexão revogada" });
    res.json(entrega);
  });
  const museSyncTimer = setInterval(() => { sincronizarFila().catch(() => {}); }, 5 * 60 * 1000);
  museSyncTimer.unref?.();
  registerOportunidades(app);

  const globalWeatherTimer = setInterval(async () => {
    try {
      io.emit("global_weather_update", await fetchGlobalWeather());
    } catch (error) {
      log(`Falha ao atualizar grade global: ${(error as Error).message}`, "weather");
    }
  }, 60 * 60 * 1000);
  globalWeatherTimer.unref?.();

  const globalHazardsTimer = setInterval(async () => {
    try {
      io.emit("global_hazards_update", await fetchGlobalHazards());
    } catch (error) {
      log(`Falha ao atualizar eventos globais: ${(error as Error).message}`, "weather");
    }
  }, 10 * 60 * 1000);
  globalHazardsTimer.unref?.();

  // ── Clima ───────────────────────────────────────────────
  app.get("/api/weather", async (req, res) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const name = typeof req.query.name === "string" ? req.query.name : DEFAULT_WEATHER_LOCATION.name;
      const isDefault = !Number.isFinite(lat) && !Number.isFinite(lng);
      if (isDefault && lastWeather) return res.json(lastWeather);
      if (!isDefault && (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)) {
        return res.status(400).json({ error: "Coordenadas climáticas inválidas" });
      }
      const data = await fetchWeather(isDefault ? DEFAULT_WEATHER_LOCATION : { lat, lng, name });
      lastWeather = data;
      res.json(data);
    } catch { res.status(503).json({ error: "Serviço climático indisponível" }); }
  });

  // ── Leitura real das vias (OpenStreetMap / Overpass) ─────────
  app.get("/api/road-context", async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return res.status(400).json({ error: "Coordenadas inválidas" });
    }
    const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
    const cached = roadContextCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return res.json(cached.data);
    try {
      const query = `[out:json][timeout:8];way(around:700,${lat},${lng})[highway];out tags center;`;
      const overpassEndpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
      ];
      let payload: { elements?: Array<{ tags?: Record<string, string> }> } | null = null;
      for (const endpoint of overpassEndpoints) {
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "RUA-RedeUrbanaDeAcao/1.0" },
            body: `data=${encodeURIComponent(query)}`,
            signal: AbortSignal.timeout(9000),
          });
          if (response.ok) {
            payload = await response.json() as { elements?: Array<{ tags?: Record<string, string> }> };
            break;
          }
        } catch {
          // Try the next public Overpass mirror before reporting a failure.
        }
      }
      if (!payload) throw new Error("Overpass indisponível");
      const seen = new Set<string>();
      const roads = (payload.elements ?? []).map((element) => element.tags ?? {}).map((tags) => {
        const name = tags.name ?? tags.ref ?? "Via sem nome";
        return {
          name,
          highwayLabel: highwayLabel(tags.highway),
          surfaceLabel: surfaceLabel(tags.surface),
          litLabel: tags.lit ? (tags.lit === "yes" ? "iluminada" : `iluminação: ${tags.lit}`) : undefined,
        };
      }).filter((road) => {
        const fingerprint = `${road.name}|${road.highwayLabel}|${road.surfaceLabel}`;
        if (seen.has(fingerprint)) return false;
        seen.add(fingerprint);
        return true;
      }).slice(0, 8);
      const data = { source: "OpenStreetMap / Overpass", roads };
      roadContextCache.set(key, { expiresAt: Date.now() + 5 * 60 * 1000, data });
      return res.json(data);
    } catch {
      return res.status(502).json({ error: "A leitura aberta das vias está indisponível no momento" });
    }
  });

  // ── Imagens públicas de rua (KartaView, quando houver cobertura) ──
  app.get("/api/street-imagery", async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const zoomLevel = Math.min(19, Math.max(10, Number(req.query.zoomLevel) || 16));
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return res.status(400).json({ error: "Coordenadas inválidas" });
    }
    const key = `imagery:${lat.toFixed(3)},${lng.toFixed(3)},${zoomLevel}`;
    const cached = roadContextCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return res.json(cached.data);
    try {
      const endpoint = new URL("https://api.openstreetcam.org/2.0/photo/");
      endpoint.searchParams.set("lat", String(lat));
      endpoint.searchParams.set("lng", String(lng));
      endpoint.searchParams.set("zoomLevel", String(zoomLevel));
      endpoint.searchParams.set("join", "sequence");
      endpoint.searchParams.set("orderBy", "id");
      endpoint.searchParams.set("orderDirection", "desc");
      const response = await fetch(endpoint, { headers: { "User-Agent": "RUA-RedeUrbanaDeAcao/1.0" } });
      if (!response.ok) throw new Error(`KartaView ${response.status}`);
      const payload = await response.json() as { result?: unknown; status?: { apiCode?: number } };
      const rawItems = Array.isArray(payload.result)
        ? payload.result
        : payload.result && typeof payload.result === "object" && Array.isArray((payload.result as { data?: unknown[] }).data)
          ? (payload.result as { data: unknown[] }).data
          : [];
      const images = rawItems.slice(0, 12).map((item) => {
        const value = item as Record<string, unknown>;
        const sequence = value.sequence as Record<string, unknown> | undefined;
        const photoUrl = value.photoUrl ?? value.lth_name ?? value.name ?? value.image;
        return {
          id: String(value.id ?? value.photoId ?? crypto.randomUUID()),
          url: typeof photoUrl === "string" && photoUrl.startsWith("http") ? photoUrl : null,
          lat: Number(value.lat ?? value.latitude ?? sequence?.lat),
          lng: Number(value.lng ?? value.longitude ?? sequence?.lng),
          capturedAt: value.dateAdded ?? value.date_added ?? value.timestamp ?? null,
        };
      }).filter((image) => image.url && Number.isFinite(image.lat) && Number.isFinite(image.lng));
      const data = {
        source: "KartaView",
        available: images.length > 0,
        images,
        message: images.length > 0
          ? "Imagens públicas disponíveis nesta área."
          : "Nenhuma imagem pública de rua encontrada nesta área.",
      };
      roadContextCache.set(key, { expiresAt: Date.now() + 5 * 60 * 1000, data });
      return res.json(data);
    } catch {
      return res.status(502).json({ error: "A fonte pública de imagens está indisponível no momento" });
    }
  });

  // ── Denúncias ───────────────────────────────────────────
  app.get("/api/posts", exigirLogin, async (req, res) => {
    try {
      const { type } = req.query;
      const posts = type && typeof type === "string" && type !== "todos"
        ? await storage.getPostsByType(type)
        : await storage.getPosts();
      res.json(posts);
    } catch { res.status(500).json({ error: "Erro ao buscar posts" }); }
  });

  app.post("/api/posts", exigirLogin, async (req, res) => {
    try {
      const parsed = insertPostSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
      const post = await storage.createPost({ ...parsed.data, author: (req as any).usuario.username });
      io.emit("novo_post", post);
      await publishLocalBotAlert(io, post);
      io.emit("analise_sinais", {
        kind: "denuncia",
        source: "RUA",
        postId: post.id,
        location: post.lat != null && post.lng != null ? { lat: post.lat, lng: post.lng } : null,
        updatedAt: post.createdAt,
      });
      return res.status(201).json(post);
    } catch (e) { console.error(e); res.status(500).json({ error: "Erro ao criar post" }); }
  });

  app.get("/api/ranking", exigirLogin, async (_req, res) => {
    try { res.json(await storage.getRanking()); }
    catch { res.status(500).json({ error: "Erro ao buscar ranking" }); }
  });

  // ── Social: Grupos ──────────────────────────────────────
  app.get("/api/social/grupos", exigirLogin, async (_req, res) => {
    try { res.json(await storage.getGrupos()); }
    catch { res.status(500).json({ error: "Erro ao buscar grupos" }); }
  });

  // ── Social: Posts ───────────────────────────────────────
  app.get("/api/social/posts", exigirLogin, async (req, res) => {
    try {
      const { grupo } = req.query;
      res.json(await storage.getSocialPosts(typeof grupo === "string" ? grupo : undefined));
    } catch { res.status(500).json({ error: "Erro ao buscar posts sociais" }); }
  });

  app.get("/api/feed", exigirLogin, async (req, res) => {
    try {
      const grupo = typeof req.query.grupo === "string" ? req.query.grupo : undefined;
      const latQ = Number(req.query.lat), lngQ = Number(req.query.lng);
      const climaLocal = Number.isFinite(latQ) && Number.isFinite(lngQ) && Math.abs(latQ) <= 90 && Math.abs(lngQ) <= 180
        ? await fetchWeather({ lat: latQ, lng: lngQ, name: typeof req.query.name === "string" ? req.query.name.slice(0, 80) : "Seu local" }).catch(() => null) : null;
      const [socialPosts, botAlerts, globalGrid, globalHazards, mundo] = await Promise.all([
        storage.getSocialPosts(grupo),
        storage.getBotAlerts(50),
        fetchGlobalWeather().catch(() => null),
        fetchGlobalHazards().catch(() => null),
        atualizarMundo().catch(() => null),
      ]);
      const publicacoes = (getDb().prepare(
        `SELECT p.*, u.username, u.handle, u.avatar_url FROM publicacoes p JOIN users u ON u.id = p.user_id
         WHERE p.status IN ('aprovado','restrito') ORDER BY p.created_at DESC LIMIT 50`).all() as any[])
        .map((r) => ({ id: r.id, itemType: "publicacao" as const, autor: r.username, handle: r.handle,
          avatarUrl: r.avatar_url, conteudo: r.texto, categoria: r.categoria, local: r.local,
          lat: r.lat, lng: r.lng, midiaUrl: r.midia_url, midiaTipo: r.midia_tipo, altText: r.alt_text,
          sensivel: !!r.sensivel, status: r.status, likes: r.likes, createdAt: r.created_at }));
      const items = [
        ...publicacoes,
        ...socialPosts.map((post) => ({ ...post, itemType: "social" as const })),
        ...botAlerts,
        ...weatherForecastFeedItems(climaLocal ?? lastWeather),
        ...globalHeatForecastFeedItems(globalGrid),
        ...globalHazardFeedItems(globalHazards),
        ...(mundo ? mundoFeedItems(mundo) : []),
      ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json({
        items,
        generatedAt: new Date().toISOString(),
        counts: {
          total: items.length,
          alerts: botAlerts.length,
          community: socialPosts.length,
        },
      });
    } catch {
      res.status(500).json({ error: "Erro ao montar o feed em tempo real" });
    }
  });

  app.post("/api/social/posts", exigirLogin, async (req, res) => {
    try {
      const { grupoId, conteudo } = req.body;
      if (!conteudo) return res.status(400).json({ error: "Conteúdo é obrigatório" });
      const post = await storage.createSocialPost((req as any).usuario.username, grupoId ?? null, String(conteudo).slice(0, 2000), null);
      io.emit("novo_social_post", post);
      io.emit("novo_feed_item", { ...post, itemType: "social" });
      return res.status(201).json(post);
    } catch { res.status(500).json({ error: "Erro ao criar post social" }); }
  });

  app.post("/api/social/posts/:id/like", exigirLogin, async (req, res) => {
    try {
      await storage.likeSocialPost(String(req.params.id));
      res.json({ ok: true });
    } catch { res.status(500).json({ error: "Erro ao curtir" }); }
  });

  // ── Social: Comentários ─────────────────────────────────
  app.get("/api/social/comentarios/:postId", exigirLogin, async (req, res) => {
    try { res.json(await storage.getComentarios(String(req.params.postId))); }
    catch { res.status(500).json({ error: "Erro ao buscar comentários" }); }
  });

  app.post("/api/social/comentarios", exigirLogin, async (req, res) => {
    try {
      const { postId, texto } = req.body;
      if (!postId || !texto) return res.status(400).json({ error: "Campos obrigatórios ausentes" });
      const comentario = await storage.createComentario(postId, (req as any).usuario.username, String(texto).slice(0, 1000));
      io.emit("novo_comentario", comentario);
      return res.status(201).json(comentario);
    } catch { res.status(500).json({ error: "Erro ao comentar" }); }
  });

  registerSocialRoutes(app, (evento, dados) => io.emit(evento, dados));

  return httpServer;
}
