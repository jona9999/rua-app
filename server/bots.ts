/**
 * EXPLICAÇÃO DIDÁTICA — server/bots.ts
 * O que é: Robôs internos de alerta/coleta.
 * ⚠️ CUIDADO: alerta simulado tem que ser rotulado.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import type { Server as HttpServer } from "http";
import type { Server as SocketIOServer } from "socket.io";
import type { WeatherData } from "./weather";
import { DEFAULT_WEATHER_LOCATION, fetchWeather } from "./weather";
import { storage, type BotAlert, type BotAlertKind, type BotAlertLevel } from "./storage";
import { log } from "./index";

type FeedSource = { kind: BotAlertKind; url: string; label: string; global?: boolean };

const BOT_POLL_MS = 15 * 60 * 1000;
const NEWS_SOURCES: FeedSource[] = [
  {
    kind: "news",
    label: "Google Notícias · Souto Soares",
    url: "https://news.google.com/rss/search?q=%22Souto+Soares%22+Bahia&hl=pt-BR&gl=BR&ceid=BR:pt-419",
  },
  {
    kind: "news",
    label: "Google Notícias · Chapada Diamantina",
    url: "https://news.google.com/rss/search?q=%22Chapada+Diamantina%22+chuva+Defesa+Civil&hl=pt-BR&gl=BR&ceid=BR:pt-419",
  },
  { kind: "news", global: true, label: "Mundo em alerta · guerras e geopolítica", url: "https://news.google.com/rss/search?q=guerra+OR+conflito+OR+ataque+militar&hl=pt-BR&gl=BR&ceid=BR:pt-419" },
  { kind: "news", global: true, label: "Mundo em alerta · vigilância e controle", url: "https://news.google.com/rss/search?q=vigil%C3%A2ncia+OR+reconhecimento+facial+OR+censura+OR+controle+social&hl=pt-BR&gl=BR&ceid=BR:pt-419" },
  { kind: "news", global: true, label: "Mundo em alerta · guerra ao vivo", url: "https://news.google.com/rss/search?q=guerra+ao+vivo+OR+bombardeio+OR+m%C3%ADssil+OR+invas%C3%A3o&hl=pt-BR&gl=BR&ceid=BR:pt-419" },
  { kind: "news", global: true, label: "Mundo em alerta · tensão nuclear e OTAN", url: "https://news.google.com/rss/search?q=nuclear+OR+OTAN+OR+armas+OR+defesa+a%C3%A9rea&hl=pt-BR&gl=BR&ceid=BR:pt-419" },
  { kind: "news", global: true, label: "BRICS · união e expansão", url: "https://news.google.com/rss/search?q=BRICS&hl=pt-BR&gl=BR&ceid=BR:pt-419" },
  { kind: "news", global: true, label: "Mundo em alerta · Cuba e Caribe", url: "https://news.google.com/rss/search?q=Cuba+OR+Caribe+tens%C3%A3o+OR+crise&hl=pt-BR&gl=BR&ceid=BR:pt-419" },
  { kind: "news", global: true, label: "Mundo em alerta · crises e poder", url: "https://news.google.com/rss/search?q=crise+humanit%C3%A1ria+OR+san%C3%A7%C3%B5es+OR+golpe+de+Estado&hl=pt-BR&gl=BR&ceid=BR:pt-419" },
];

function normalizeXmlText(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function readTag(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return match ? normalizeXmlText(match[1]) : "";
}

function readSource(block: string) {
  const match = block.match(/<source(?:\s+url="([^"]*)")?>([\s\S]*?)<\/source>/i);
  return {
    name: match ? normalizeXmlText(match[2]) : "",
    url: match?.[1] ?? "",
  };
}

function isOfficialHost(url: string) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.endsWith(".gov.br") || host.endsWith(".ba.gov.br") || host.includes("defesacivil");
  } catch {
    return false;
  }
}

function isRelevantToFocus(text: string, official: boolean) {
  const normalized = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const focusTerms = ["souto soares", "chapada diamantina", "seabra", "irece", "morro do chapeu", "canarana", "iraquara", "palmeiras", "lencois"];
  if (focusTerms.some((term) => normalized.includes(term))) return true;
  const stateRiskTerms = ["chuva intensa", "chuvas intensas", "defesa civil", "alerta", "enchente", "alagamento", "deslizamento", "temporal", "inundacao"];
  return official && normalized.includes("bahia") && stateRiskTerms.some((term) => normalized.includes(term));
}

function levelForWeather(weather: WeatherData): BotAlertLevel {
  if (weather.alertLevel === "critico") return "critical";
  if (weather.alertLevel === "alto") return "high";
  return "normal";
}

function weatherAlert(weather: WeatherData) {
  const level = levelForWeather(weather);
  return {
    botId: "rua-clima",
    kind: "weather" as const,
    sourceType: "clima_real",
    sourceName: "Open-Meteo · clima real",
    sourceUrl: "https://open-meteo.com/",
    title: weather.alertLevel === "normal" ? `Boletim do clima · ${weather.weatherDescription}` : weather.alertTitle,
    message: weather.alertMessage || `Temperatura atual de ${weather.temperature}°C em ${DEFAULT_WEATHER_LOCATION.name}.`,
    level,
    confidence: 95,
    lat: DEFAULT_WEATHER_LOCATION.lat,
    lng: DEFAULT_WEATHER_LOCATION.lng,
    neighborhood: DEFAULT_WEATHER_LOCATION.name,
    fingerprint: `weather:${DEFAULT_WEATHER_LOCATION.name}:${weather.weatherCode}:${weather.alertLevel}:${Math.round(weather.precipitation)}`,
    observedAt: weather.updatedAt,
    expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
  };
}

function localAlert(post: { id: string; title: string; description: string; gravity?: string | null; lat?: number | null; lng?: number | null; neighborhood?: string | null }) {
  const level: BotAlertLevel = post.gravity === "critica" ? "critical" : post.gravity === "alta" ? "high" : "normal";
  return {
    botId: "rua-sinal-local",
    kind: "local" as const,
    sourceType: "denuncia_comunitaria",
    sourceName: "RUA · denúncia comunitária",
    sourceUrl: null,
    title: `Novo sinal local · ${post.title}`,
    message: `Uma denúncia foi recebida${post.neighborhood ? ` em ${post.neighborhood}` : ""}. ${post.description.slice(0, 240)}${post.description.length > 240 ? "…" : ""} Esta publicação registra um relato e precisa de validação local.`,
    level,
    confidence: 70,
    lat: post.lat ?? null,
    lng: post.lng ?? null,
    neighborhood: post.neighborhood ?? null,
    fingerprint: `local:${post.id}`,
    observedAt: new Date().toISOString(),
    expiresAt: null,
  };
}

async function publish(io: SocketIOServer, alert: Omit<BotAlert, "id" | "itemType" | "createdAt">) {
  const created = await storage.createBotAlert(alert);
  if (!created) return null;
  io.emit("novo_alerta_bot", created);
  io.emit("analise_sinais", {
    kind: "bot",
    botId: created.botId,
    source: created.sourceName,
    level: created.level,
    updatedAt: created.createdAt,
  });
  return created;
}

export async function publishLocalBotAlert(io: SocketIOServer, post: Parameters<typeof localAlert>[0]) {
  return publish(io, localAlert(post));
}

async function pollWeather(io: SocketIOServer) {
  try {
    const weather = await fetchWeather(DEFAULT_WEATHER_LOCATION);
    await publish(io, weatherAlert(weather));
  } catch (error) {
    log(`Falha no bot de clima: ${(error as Error).message}`, "bots");
  }
}

export async function publishWeatherBotAlert(io: SocketIOServer, weather: WeatherData) {
  if (weather.source !== "Open-Meteo") return null;
  return publish(io, weatherAlert(weather));
}

function parseRss(xml: string, source: FeedSource) {
  const itemBlocks = xml.match(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi) ?? [];
  return itemBlocks.slice(0, 8).map((block) => {
    const itemSource = readSource(block);
    const sourceUrl = readTag(block, "link");
    const official = isOfficialHost(itemSource.url || sourceUrl);
    const kind: BotAlertKind = official ? "official" : source.kind;
    const sourceName = official
      ? `${(itemSource.name || "Órgão oficial").replace(/^[\-\s]+/, "")} · fonte oficial`
      : (itemSource.name || source.label).replace(/^[\-\s]+/, "");
    const title = readTag(block, "title");
    const description = readTag(block, "description");
    const pubDate = readTag(block, "pubDate");
    if (!title || !sourceUrl) return null;
    if (!source.global && !isRelevantToFocus(`${title} ${description}`, official)) return null;
    return {
      botId: official ? "rua-fonte-oficial" : "rua-noticias",
      kind,
      sourceType: official ? "orgao_oficial" : "noticia_externa",
      sourceName,
      sourceUrl,
      title: official ? `Comunicado oficial · ${title}` : source.global ? `Mundo em alerta · ${title}` : `Notícia local · ${title}`,
      message: `${description.slice(0, 260)}${description.length > 260 ? "…" : ""} Leia a publicação original para contexto completo.`.trim(),
      level: "normal" as const,
      confidence: official ? 95 : 75,
      lat: null,
      lng: null,
      neighborhood: source.global ? "Mundo" : "Bahia",
      fingerprint: `rss:${sourceUrl}`,
      observedAt: pubDate && !Number.isNaN(Date.parse(pubDate)) ? new Date(pubDate).toISOString() : new Date().toISOString(),
      expiresAt: null,
    };
  }).filter(Boolean) as Array<Omit<BotAlert, "id" | "itemType" | "createdAt">>;
}

async function pollNews(io: SocketIOServer) {
  for (const source of NEWS_SOURCES) {
    try {
      const response = await fetch(source.url, { headers: { "User-Agent": "RUA-Bot/1.0" }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) continue;
      const xml = await response.text();
      for (const alert of parseRss(xml, source)) await publish(io, alert);
    } catch (error) {
      log(`Fonte externa indisponível (${source.label}): ${(error as Error).message}`, "bots");
    }
  }
}

export function startBots(io: SocketIOServer) {
  pollNews(io);
  const timer = setInterval(() => {
    pollNews(io);
  }, BOT_POLL_MS);
  timer.unref?.();
}