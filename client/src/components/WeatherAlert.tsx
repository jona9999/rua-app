/**
 * EXPLICAÇÃO DIDÁTICA — client/src/components/WeatherAlert.tsx
 * O que é: Cartão de alerta de clima.
 * ⚠️ CUIDADO: mostrar fonte e hora.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useState, useEffect } from "react";
import { getSocket } from "@/lib/socket";
import { Button } from "@/components/ui/button";
import {
  CloudRain,
  CloudLightning,
  Wind,
  Thermometer,
  Droplets,
  Phone,
  MapPin,
  X,
  ChevronDown,
  ChevronUp,
  AlertOctagon,
  AlertTriangle,
  Info,
  Sun,
  Eye,
} from "lucide-react";

export type AlertLevel = "critico" | "alto" | "medio" | "baixo" | "normal";

export interface ForecastDay {
  date: string;
  weatherCode: number;
  description: string;
  temperatureMax: number | null;
  precipitationSum: number;
  precipitationProbability: number;
  alertLevel: AlertLevel;
  heatSignal: boolean;
}

export interface WeatherData {
  latitude: number;
  longitude: number;
  source: string;
  locationName: string;
  temperature: number;
  precipitation: number;
  windspeed: number;
  humidity: number;
  weatherCode: number;
  weatherDescription: string;
  alertLevel: AlertLevel;
  alertTitle: string;
  alertMessage: string;
  emergencyAction: boolean;
  avoidAreas: string[];
  emergencyNumbers: { label: string; number: string }[];
  forecast: ForecastDay[];
  updatedAt: string;
}

const levelConfig: Record<
  AlertLevel,
  {
    bg: string;
    border: string;
    icon: any;
    iconColor: string;
    labelColor: string;
    label: string;
  }
> = {
  critico: {
    bg: "bg-red-950/60",
    border: "border-red-500/70",
    icon: AlertOctagon,
    iconColor: "text-red-400",
    labelColor: "text-red-300",
    label: "ALERTA CRÍTICO",
  },
  alto: {
    bg: "bg-orange-950/50",
    border: "border-orange-500/60",
    icon: AlertTriangle,
    iconColor: "text-orange-400",
    labelColor: "text-orange-300",
    label: "ALERTA ALTO",
  },
  medio: {
    bg: "bg-yellow-950/40",
    border: "border-yellow-500/50",
    icon: CloudRain,
    iconColor: "text-yellow-400",
    labelColor: "text-yellow-300",
    label: "ATENÇÃO",
  },
  baixo: {
    bg: "bg-blue-950/40",
    border: "border-blue-500/40",
    icon: CloudRain,
    iconColor: "text-blue-400",
    labelColor: "text-blue-300",
    label: "INFORMATIVO",
  },
  normal: {
    bg: "bg-emerald-950/30",
    border: "border-emerald-500/30",
    icon: Sun,
    iconColor: "text-emerald-400",
    labelColor: "text-emerald-300",
    label: "BOM TEMPO",
  },
};

const forecastLevelColors: Record<AlertLevel, string> = {
  critico: "text-red-400 bg-red-500/10 border-red-500/30",
  alto: "text-orange-400 bg-orange-500/10 border-orange-500/30",
  medio: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30",
  baixo: "text-blue-400 bg-blue-500/10 border-blue-500/30",
  normal: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

function weatherEmoji(code: number): string {
  if (code >= 95) return "⛈️";
  if (code >= 80) return "🌧️";
  if (code >= 61) return "🌧️";
  if (code >= 51) return "🌦️";
  if (code >= 45) return "🌫️";
  if (code >= 3) return "☁️";
  if (code >= 1) return "🌤️";
  return "☀️";
}

interface Props {
  initialData?: WeatherData | null;
}

export default function WeatherAlert({ initialData }: Props) {
  const [weather, setWeather] = useState<WeatherData | null>(
    initialData ?? null,
  );
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [isNew, setIsNew] = useState(false);

  useEffect(() => {
    const socket = getSocket();

    function handleUpdate(data: WeatherData) {
      setWeather(data);
      if (data.alertLevel === "critico" || data.alertLevel === "alto") {
        setDismissed(false);
        setExpanded(true);
        setIsNew(true);
        setTimeout(() => setIsNew(false), 3000);
      }
    }

    socket.on("clima_update", handleUpdate);
    socket.on("alerta_clima", (data: WeatherData) => {
      handleUpdate(data);
    });

    if (!weather) {
      fetch("/api/weather")
        .then((r) => r.json())
        .then(handleUpdate)
        .catch(() => {});
    }

    return () => {
      socket.off("clima_update");
      socket.off("alerta_clima");
    };
  }, []);

  if (!weather || dismissed) return null;

  const cfg = levelConfig[weather.alertLevel];
  const AlertIcon = cfg.icon;
  const isCritical =
    weather.alertLevel === "critico" || weather.alertLevel === "alto";

  return (
    <div
      className={`rounded-xl border ${cfg.bg} ${cfg.border} overflow-hidden transition-all duration-300 ${isNew ? "ring-2 ring-offset-2 ring-offset-background ring-red-500" : ""}`}
      data-testid="weather-alert-panel"
    >
      {/* Header sempre visível */}
      <div
        className="flex items-center gap-3 p-3 cursor-pointer select-none"
        onClick={() => setExpanded((v) => !v)}
        data-testid="weather-alert-header"
      >
        <AlertIcon
          className={`w-5 h-5 flex-shrink-0 ${cfg.iconColor} ${weather.alertLevel === "critico" ? "animate-pulse" : ""}`}
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-bold ${cfg.labelColor}`}>
              {cfg.label}
            </span>
            <span className="text-xs text-foreground font-medium truncate">
              {weather.alertLevel === "normal"
                ? `${weather.weatherDescription} · ${weather.temperature}°C`
                : weather.alertTitle}
            </span>
          </div>
          {!expanded && weather.alertMessage && (
            <p className="text-[10px] text-muted-foreground truncate mt-0.5">
              {weather.alertMessage}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-muted-foreground hidden sm:block">
            {weather.temperature}°C
          </span>
          <Button
            size="icon"
            variant="ghost"
            className="h-5 w-5 text-muted-foreground"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
          >
            {expanded ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </Button>
          {!isCritical && (
            <Button
              size="icon"
              variant="ghost"
              className="h-5 w-5 text-muted-foreground"
              onClick={(e) => {
                e.stopPropagation();
                setDismissed(true);
              }}
              data-testid="button-dismiss-weather"
            >
              <X className="w-3 h-3" />
            </Button>
          )}
        </div>
      </div>

      {/* Corpo expandido */}
      {expanded && (
        <div className="px-4 pb-4 space-y-4">
          {/* Mensagem de alerta */}
          {weather.alertMessage && (
            <p className="text-sm text-foreground leading-relaxed border-t border-white/10 pt-3">
              {weather.alertMessage}
            </p>
          )}

          {/* Métricas atuais */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-black/20 rounded-lg p-2 text-center">
              <Thermometer className="w-4 h-4 mx-auto text-orange-400 mb-1" />
              <p className="text-lg font-bold text-foreground">
                {weather.temperature}°C
              </p>
              <p className="text-[10px] text-muted-foreground">Temperatura</p>
            </div>
            <div className="bg-black/20 rounded-lg p-2 text-center">
              <CloudRain className="w-4 h-4 mx-auto text-blue-400 mb-1" />
              <p className="text-lg font-bold text-foreground">
                {weather.precipitation}mm
              </p>
              <p className="text-[10px] text-muted-foreground">Chuva/hora</p>
            </div>
            <div className="bg-black/20 rounded-lg p-2 text-center">
              <Wind className="w-4 h-4 mx-auto text-cyan-400 mb-1" />
              <p className="text-lg font-bold text-foreground">
                {weather.windspeed}km/h
              </p>
              <p className="text-[10px] text-muted-foreground">Vento</p>
            </div>
            <div className="bg-black/20 rounded-lg p-2 text-center">
              <Droplets className="w-4 h-4 mx-auto text-blue-300 mb-1" />
              <p className="text-lg font-bold text-foreground">
                {weather.humidity}%
              </p>
              <p className="text-[10px] text-muted-foreground">Umidade</p>
            </div>
          </div>

          {/* Áreas para evitar */}
          {weather.avoidAreas.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-destructive" />
                Evite passar por:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {weather.avoidAreas.map((area) => (
                  <span
                    key={area}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-destructive/15 border border-destructive/30 text-destructive"
                    data-testid={`avoid-area-${area}`}
                  >
                    ⚠️ {area}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Números de emergência */}
          {(weather.alertLevel === "critico" ||
            weather.alertLevel === "alto") && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-primary" />
                {weather.emergencyAction
                  ? "Ligue agora para emergências:"
                  : "Contatos úteis:"}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {weather.emergencyNumbers.map((n) => (
                  <a
                    key={n.number}
                    href={`tel:${n.number}`}
                    className={`flex flex-col items-center p-2 rounded-lg border text-center transition-colors hover:opacity-80 ${
                      weather.emergencyAction
                        ? "bg-destructive/15 border-destructive/40 text-destructive"
                        : "bg-primary/10 border-primary/30 text-primary"
                    }`}
                    data-testid={`emergency-call-${n.number}`}
                  >
                    <Phone className="w-4 h-4 mb-1" />
                    <span className="text-sm font-bold">{n.number}</span>
                    <span className="text-[10px]">{n.label}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Previsão próximos dias */}
          {weather.forecast.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-primary" />
                Previsão próximos dias:
              </p>
              <div className="grid grid-cols-3 gap-2">
                {weather.forecast.map((day) => (
                  <div
                    key={day.date}
                    className={`rounded-lg border p-2 text-center ${forecastLevelColors[day.alertLevel]}`}
                    data-testid={`forecast-day-${day.date}`}
                  >
                    <p className="text-[10px] text-muted-foreground">
                      {formatDate(day.date)}
                    </p>
                    <p className="text-xl my-0.5">
                      {weatherEmoji(day.weatherCode)}
                    </p>
                    <p className="text-[10px] font-medium">{day.description}</p>
                    <p className="text-[10px] mt-0.5">
                      💧 {day.precipitationProbability}%
                    </p>
                    {day.precipitationSum > 0 && (
                      <p className="text-[10px]">
                        {day.precipitationSum.toFixed(1)}mm
                      </p>
                    )}
                    <p className="text-[10px] font-semibold">
                      {day.temperatureMax == null ? "Máx. —" : `Máx. ${day.temperatureMax.toFixed(1)}°C`}
                    </p>
                    {day.heatSignal && <p className="text-[9px]">Sinal de calor</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-[10px] text-muted-foreground text-right">
            Atualizado:{" "}
            {new Date(weather.updatedAt).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            · {weather.source}
          </p>
        </div>
      )}
    </div>
  );
}
