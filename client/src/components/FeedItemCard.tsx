/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/FeedItemCard.tsx
 * O que é: Cartão de um item do feed: autor, votos, categoria, local.
 * ✅ PODE ALTERAR visual; ⚠️ voto é salvo no servidor.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import {
  BadgeCheck, Bot, CheckCircle2, CloudSun, ExternalLink, MapPin,
  Newspaper, Radio, ShieldAlert, ShieldCheck, Siren, Users
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export interface BotFeedItem {
  id: string;
  itemType: "bot";
  botId: string;
  kind: "weather" | "local" | "official" | "news";
  sourceType: string;
  sourceName: string;
  sourceUrl: string | null;
  title: string;
  message: string;
  level: "critical" | "high" | "medium" | "low" | "normal";
  confidence: number;
  lat: number | null;
  lng: number | null;
  neighborhood: string | null;
  observedAt: string;
  createdAt: string;
  expiresAt: string | null;
}

export interface SocialFeedItem {
  id: string;
  itemType: "social";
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

export type FeedItem = BotFeedItem | SocialFeedItem;

function timeAgo(dateStr: string) {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000));
  if (diff < 60) return "agora";
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)}d`;
  return new Date(dateStr).toLocaleDateString("pt-BR");
}

const kindConfig = {
  weather: { label: "Clima real", color: "text-sky-300 border-sky-400/30 bg-sky-400/10", icon: CloudSun },
  local: { label: "Sinal local", color: "text-amber-300 border-amber-400/30 bg-amber-400/10", icon: Radio },
  official: { label: "Fonte oficial", color: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10", icon: ShieldCheck },
  news: { label: "Notícia externa", color: "text-violet-300 border-violet-400/30 bg-violet-400/10", icon: Newspaper },
} as const;

const levelConfig = {
  critical: { label: "Prioridade crítica", className: "text-red-300 border-red-400/40 bg-red-500/10", icon: Siren },
  high: { label: "Atenção", className: "text-orange-300 border-orange-400/40 bg-orange-500/10", icon: ShieldAlert },
  medium: { label: "Atenção moderada", className: "text-yellow-300 border-yellow-400/40 bg-yellow-500/10", icon: ShieldAlert },
  low: { label: "Informativo", className: "text-sky-300 border-sky-400/40 bg-sky-500/10", icon: CloudSun },
  normal: { label: "Monitorado", className: "text-cyan-300 border-cyan-400/30 bg-cyan-400/10", icon: CheckCircle2 },
} as const;

function BotAvatar({ kind }: { kind: BotFeedItem["kind"] }) {
  const Icon = kindConfig[kind].icon;
  return (
    <div className={`feed-bot-avatar ${kind}`}>
      <Icon className="w-5 h-5" />
    </div>
  );
}

export function BotFeedCard({ item }: { item: BotFeedItem }) {
  const kind = kindConfig[item.kind];
  const level = levelConfig[item.level];
  const LevelIcon = level.icon;
  const KindIcon = kind.icon;
  const isForecast = item.sourceType === "weather_forecast_72h" || item.sourceType === "gfs_apparent_temperature_72h";
  const isLive = !isForecast && (item.kind === "weather" || item.kind === "local");
  const eventTime = isLive ? item.createdAt : item.observedAt;
  return (
    <Card className={`feed-item-card feed-bot-card ${item.level === "critical" ? "feed-critical" : ""}`} data-testid={`card-bot-alert-${item.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <BotAvatar kind={item.kind} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold text-foreground">{item.botId === "rua-fonte-oficial" ? "Fonte oficial" : item.botId === "rua-noticias" ? "RUA Notícias" : item.botId === "rua-previsao" || item.botId === "rua-previsao-global" ? "RUA Previsão" : item.botId === "rua-clima" ? "RUA Clima" : "RUA Sinal Local"}</span>
                  <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${kind.color}`}>
                    <KindIcon className="w-3 h-3 mr-1" />
                    {isForecast && item.sourceType === "gfs_apparent_temperature_72h" ? "Previsão GFS" : kind.label}
                  </Badge>
                </div>
                <span className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                  <BadgeCheck className="w-3 h-3 text-primary" /> {item.sourceName}
                </span>
              </div>
              <span className="flex flex-shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
                  <Radio className="w-3 h-3 text-primary" /> {isForecast ? "PREVISÃO · 72H" : isLive ? "AO VIVO" : "FONTE ATUALIZADA"}
              </span>
            </div>

            <h3 className="mt-3 text-sm font-semibold leading-snug text-foreground">{item.title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.message}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${level.className}`}>
                <LevelIcon className="mr-1 h-3 w-3" /> {level.label}
              </Badge>
              {item.neighborhood && (
                <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                  <MapPin className="h-3 w-3 text-primary" /> {item.neighborhood}
                </span>
              )}
              <span className="text-[10px] text-muted-foreground">{isLive ? timeAgo(eventTime) : `publicado ${timeAgo(eventTime)}`}</span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 border-t border-border/40 pt-3">
              <span className="text-[10px] text-muted-foreground">
                Origem: <b className="text-foreground">{isForecast ? "previsão automatizada · não oficial" : `${item.confidence}% rastreabilidade`}</b>
              </span>
              {item.sourceUrl && (
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-primary/30 px-2.5 text-[10px] font-medium text-primary transition-colors hover:bg-primary/10"
                  onClick={(event) => event.stopPropagation()}
                >
                  Abrir fonte <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function FeedSummaryIcon({ filter }: { filter: string }) {
  if (filter === "alertas") return <Siren className="h-4 w-4" />;
  if (filter === "oficiais") return <ShieldCheck className="h-4 w-4" />;
  if (filter === "comunidade") return <Users className="h-4 w-4" />;
  if (filter === "clima") return <CloudSun className="h-4 w-4" />;
  if (filter === "infraestrutura") return <Radio className="h-4 w-4" />;
  return <Bot className="h-4 w-4" />;
}