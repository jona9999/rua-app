/**
 * EXPLICAÇÃO DIDÁTICA — client/src/pages/Home.tsx
 * O que é: Página inicial: globo, desastres no mundo, atalhos e apresentação resumida.
 * ✅ PODE ALTERAR textos e ordem dos blocos.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, AlertTriangle, Bell, ChevronRight, CloudRain, Filter,
  MapPin, Menu, Radio, ShieldAlert, Sprout, Thermometer, Wifi, X, Newspaper, Pin, Users, Swords, GraduationCap, Accessibility, Satellite, MessageSquareText
} from "lucide-react";
import type { Post } from "@shared/schema";
import type { ClimateOutlook } from "@shared/climate-outlook";
import type { WeatherData } from "@/components/WeatherAlert";
import { Button } from "@/components/ui/button";
import CreatePostDialog from "@/components/CreatePostDialog";
import BottomNav from "@/components/BottomNav";
import CreditosEquipe from "@/components/CreditosEquipe";
import PlanetGlobe, { type GlobalHazards, type GlobalVulnerabilityData, type GlobalWeatherGrid } from "@/components/PlanetGlobe";
import { IncidentIcon } from "@/components/LiveGlobe";
import { queryClient } from "@/lib/queryClient";
import { getSocket } from "@/lib/socket";
import type { FeedItem } from "@/components/FeedItemCard";

const toneFor = (post: Post) => post.gravity === "critica" ? "critical" : post.gravity === "alta" ? "high" : "normal";
const toneLabel = { critical: "CRÍTICO", high: "ATENÇÃO", normal: "MONITORADO" };

function Panel({ title, eyebrow, children, className = "" }: { title: string; eyebrow?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`ops-panel ${className}`}>
      <div className="ops-panel-heading">
        <div><span className="ops-eyebrow">{eyebrow ?? "RUA · MONITORAMENTO"}</span><h2>{title}</h2></div>
        <span className="panel-menu">•••</span>
      </div>
      {children}
    </section>
  );
}

async function buscarGradeDireto(): Promise<GlobalWeatherGrid> {
  // Direto do celular do usuário: não depende do limite de IP do servidor gratuito
  const lats = Array.from({ length: 11 }, (_, i) => -75 + i * 15);
  const lngs = Array.from({ length: 24 }, (_, i) => -180 + i * 15);
  const coords = lats.flatMap((latitude) => lngs.map((longitude) => ({ latitude, longitude })));
  const params = new URLSearchParams({
    latitude: coords.map((c) => c.latitude).join(","),
    longitude: coords.map((c) => c.longitude).join(","),
    current: "temperature_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,weather_code,cape",
    daily: "temperature_2m_min,temperature_2m_max,apparent_temperature_max,precipitation_sum,precipitation_probability_max,weather_code,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant",
    forecast_days: "4", timezone: "GMT", cell_selection: "nearest",
  });
  const r = await fetch(`https://api.open-meteo.com/v1/gfs?${params}`);
  if (!r.ok) throw new Error("Open-Meteo direto indisponível");
  const payload = await r.json();
  const points = (Array.isArray(payload) ? payload : []).flatMap((item: any) => {
    const c = item.current, d = item.daily;
    if (!c || !d?.time?.length || !Number.isFinite(c.temperature_2m)) return [];
    return [{
      latitude: item.latitude, longitude: item.longitude,
      temperatureC: c.temperature_2m, apparentTemperatureC: c.apparent_temperature,
      windSpeedKmh: c.wind_speed_10m, windDirectionDeg: c.wind_direction_10m,
      windGustKmh: c.wind_gusts_10m ?? 0, pressureHpa: c.pressure_msl ?? 0,
      weatherCode: c.weather_code ?? 0, capeJkg: c.cape ?? 0, observedAt: c.time,
      forecast: d.time.map((date: string, i: number) => ({
        date, temperatureMinC: d.temperature_2m_min[i], temperatureMaxC: d.temperature_2m_max[i],
        apparentMaxC: d.apparent_temperature_max[i], precipitationMm: d.precipitation_sum[i] ?? 0,
        precipitationProbability: d.precipitation_probability_max[i] ?? 0, weatherCode: d.weather_code[i],
        windMaxKmh: d.wind_speed_10m_max[i] ?? 0, windGustMaxKmh: d.wind_gusts_10m_max[i] ?? 0,
        windDirectionDeg: d.wind_direction_10m_dominant[i] ?? 0,
      })),
    }];
  });
  return { source: "NOAA GFS via Open-Meteo (direto)", sourceUrl: "https://open-meteo.com/en/docs/gfs-api", resolutionDegrees: 15, updatedAt: new Date().toISOString(), points };
}

export default function Home() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [lastSync, setLastSync] = useState("agora");
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    typeof Notification === "undefined" ? "default" : Notification.permission,
  );
  const notifiedHeatDays = useRef(new Set<string>());
  const notifiedHazards = useRef(new Set<string>());
  const [focus, setFocus] = useState({ lat: -12.09, lng: -41.64 });
  const [focusSelected, setFocusSelected] = useState(true);
  const focusLabel = focusSelected
    ? `${Math.abs(focus.lat).toFixed(1)}°${focus.lat < 0 ? "S" : "N"}, ${Math.abs(focus.lng).toFixed(1)}°${focus.lng < 0 ? "W" : "E"}`
    : "PLANETA INTEIRO";
  const { data: posts, isLoading } = useQuery<Post[]>({ queryKey: ["/api/posts"] });
  const weatherUrl = `/api/weather?lat=${focus.lat.toFixed(2)}&lng=${focus.lng.toFixed(2)}&name=${encodeURIComponent(focusLabel)}`;
  const { data: weather } = useQuery<WeatherData>({ queryKey: [weatherUrl], enabled: focusSelected });
  const climateOutlookUrl = `/api/climate-outlook?lat=${focus.lat.toFixed(2)}&lng=${focus.lng.toFixed(2)}&name=${encodeURIComponent(focusLabel)}`;
  const { data: climateOutlook, isLoading: climateOutlookLoading, isError: climateOutlookError } = useQuery<ClimateOutlook>({
    queryKey: [climateOutlookUrl],
    enabled: focusSelected,
    staleTime: 12 * 60 * 60 * 1000,
  });
  const { data: globalGrid } = useQuery<GlobalWeatherGrid>({
    queryKey: ["/api/global-weather"],
    queryFn: async () => {
      try {
        const r = await fetch("/api/global-weather");
        const grid = await r.json();
        if (grid?.points?.length) return grid;
      } catch { /* tenta direto */ }
      return buscarGradeDireto();
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
  const { data: globalHazards, isError: hazardsError, refetch: refetchHazards } = useQuery<GlobalHazards>({
    queryKey: ["/api/global-hazards"],
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });
  const { data: globalVulnerabilities } = useQuery<GlobalVulnerabilityData>({
    queryKey: ["/api/global-vulnerabilities"],
    staleTime: 12 * 60 * 60 * 1000,
    refetchInterval: 24 * 60 * 60 * 1000,
  });
  const { data: enso } = useQuery<{ period: string; anomalyC: number; phase: "el_nino_signal" | "la_nina_signal" | "neutral" }>({
    queryKey: ["/api/enso"],
    staleTime: 6 * 60 * 60 * 1000,
    refetchInterval: 6 * 60 * 60 * 1000,
  });
  const { data: liveFeed } = useQuery<{ items: FeedItem[] }>({ queryKey: ["/api/feed"] });

  useEffect(() => {
    const socket = getSocket();
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("novo_post", () => {
      setLastSync("agora");
      queryClient.invalidateQueries({ queryKey: ["/api/posts"] });
    });
    socket.on("analise_sinais", () => setLastSync("agora"));
    socket.on("novo_alerta_bot", () => {
      setLastSync("agora");
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
    });
    socket.on("novo_social_post", () => queryClient.invalidateQueries({ queryKey: ["/api/feed"] }));
    socket.on("clima_update", () => {
      setLastSync("agora");
      queryClient.invalidateQueries({ queryKey: [weatherUrl] });
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
    });
    socket.on("global_weather_update", (grid: GlobalWeatherGrid) => {
      queryClient.setQueryData(["/api/global-weather"], grid);
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      setLastSync("agora");
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      grid.points[0]?.forecast.slice(1, 4).forEach((day, dayIndex) => {
        const forecastIndex = dayIndex + 1;
        const date = day.date;
        const hotspot = grid.points.reduce<GlobalWeatherGrid["points"][number] | null>((highest, point) => {
          const value = point.forecast[forecastIndex]?.apparentMaxC;
          return Number.isFinite(value) && (!highest || value > highest.forecast[forecastIndex]?.apparentMaxC) ? point : highest;
        }, null);
        const key = `heat:${date}`;
        if (!hotspot || hotspot.forecast[forecastIndex].apparentMaxC < 38 || notifiedHeatDays.current.has(key)) return;
        notifiedHeatDays.current.add(key);
        new Notification(`RUA · calor aparente previsto para ${date}`, {
          body: `${hotspot.forecast[forecastIndex].apparentMaxC.toFixed(1)}°C em ${hotspot.latitude.toFixed(1)}°, ${hotspot.longitude.toFixed(1)}°. Atenção a bebês, idosos e cardiopatas. Fonte: NOAA GFS via Open-Meteo.`,
          tag: key,
        });
      });
    });
    socket.on("global_hazards_update", (hazards: GlobalHazards) => {
      queryClient.setQueryData(["/api/global-hazards"], hazards);
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      hazards.events.filter((event) => event.alertLevel === "Red" || event.alertLevel === "Orange").forEach((event) => {
        if (notifiedHazards.current.has(event.id)) return;
        notifiedHazards.current.add(event.id);
        new Notification(`RUA · ${event.kind === "cyclone" ? "ciclone" : "desastre"} monitorado`, {
          body: `${event.name}. ${event.description} Fonte: ${event.source}. Consulte o boletim oficial antes de agir.`,
          tag: event.id,
        });
      });
    });
    return () => {
      socket.off("novo_post");
      socket.off("analise_sinais");
      socket.off("novo_alerta_bot");
      socket.off("novo_social_post");
      socket.off("clima_update");
      socket.off("global_weather_update");
      socket.off("global_hazards_update");
      socket.off("connect");
      socket.off("disconnect");
    };
  }, [weatherUrl]);

  useEffect(() => {
    const handler = () => setDialogOpen(true);
    window.addEventListener("openDenunciaDialog", handler);
    return () => window.removeEventListener("openDenunciaDialog", handler);
  }, []);

  async function enableBrowserAlerts() {
    if (typeof Notification === "undefined") return;
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  }

  const allPosts = posts ?? [];
  const critical = allPosts.filter((post) => post.gravity === "critica");
  const incidents = allPosts.filter((post) => post.type === "denuncia");
  const latest = useMemo(() => allPosts.slice(0, 4), [allPosts]);
  const latestLive = useMemo(() => (liveFeed?.items ?? []).slice(0, 3), [liveFeed]);
  const riskSignal = Math.min(100, critical.length * 18 + allPosts.filter((post) => post.category === "enchente" || post.category === "incêndio").length * 10);

  return (
    <div className="rua-ops-shell">
      <header className="ops-header">
        <div className="ops-brand">
          <button className="mobile-menu" aria-label="Abrir menu"><Menu /></button>
          <div className="rua-mark"><span>R</span><span>U</span><span>A</span></div>
          <div><h1>RUA</h1><p>REDE URBANA DE AÇÃO</p></div>
        </div>
        <div className="ops-header-title">{focusLabel} <span>/</span> MONITORAMENTO GLOBAL</div>
        <div className="ops-actions">
          <span className={`connection-pill ${connected ? "is-live" : ""}`}><Wifi /> {connected ? "CONECTADO" : "CONECTANDO"}</span>
          <button
            className={`header-icon ${notificationPermission === "granted" ? "notifications-enabled" : ""}`}
            aria-label={notificationPermission === "granted" ? "Alertas deste navegador ativados" : "Ativar alertas neste navegador"}
            title={notificationPermission === "granted" ? "Alertas ativos enquanto o site estiver aberto" : "Ativar alertas enquanto o site estiver aberto"}
            onClick={enableBrowserAlerts}
          ><Bell /><i /></button>
          <Button onClick={() => setDialogOpen(true)} className="report-button"><AlertTriangle /> NOVA DENÚNCIA</Button>
        </div>
      </header>

      <main className="ops-main">
        <div className="ops-statusbar">
          <div><Radio className="status-live-icon" /><b>OPERAÇÃO AO VIVO</b><span>Última sincronização: {lastSync}</span></div>
            <div className="status-location"><MapPin /> {focusLabel} <ChevronRight /></div>
        </div>

        <a className="agro-destaque" href="/agro" data-testid="agro-destaque">
          <span className="agro-destaque-ico"><Sprout /></span>
          <span className="agro-destaque-txt"><b><Sprout aria-hidden /> AGRO — ÉPOCA DE PLANTAR</b><small>Feijão, milho, mandioca e mais: época exata pela temperatura, chuva e sua cidade. Toque pra abrir.</small></span>
          <ChevronRight />
        </a>

        <nav className="home-atalhos" aria-label="Atalhos principais da R.U.A.">
          <a href="/feed"><span aria-hidden="true"><Newspaper /></span><b>Feed</b><small>Alertas e postagens</small></a>
          <a href="/denuncias"><span aria-hidden="true"><Pin /></span><b>Denúncias</b><small>Problema da cidade → órgão certo</small></a>
          <a href="/batepapo"><span aria-hidden="true"><MessageSquareText /></span><b>Bate-papo</b><small>Conversas e grupos</small></a>
          <a href="/comunidades"><span aria-hidden="true"><Users /></span><b>Comunidades</b><small>Grupos do bairro e assuntos</small></a>
          <a href="/risco-guerras"><span aria-hidden="true"><Swords /></span><b>Risco de guerras</b><small>Zonas monitoradas e notícias</small></a>
          <button onClick={() => window.dispatchEvent(new CustomEvent("openTutorial"))}><span aria-hidden="true"><GraduationCap /></span><b>Tutorial</b><small>Aprenda a usar, passo a passo</small></button>
          <a href="/configuracoes"><span aria-hidden="true"><Accessibility /></span><b>Acessibilidade</b><small>Fonte grande, voz, vibração, contraste</small></a>
        </nav>

        <div className="ops-grid" id="conteudo">
          <div className="ops-left-column">
            <Panel title="Leitura territorial" eyebrow="RUA · ÁREA EM FOCO" className="territory-panel">
              <div className="territory-focus">
                <div className="territory-pulse"><MapPin /></div>
                <div>
                  <span>LOCALIZAÇÃO ATIVA</span>
                  <b>{focusLabel}</b>
                  <p>{globalGrid ? `${globalGrid.points.length} células do GFS cobrem o planeta. Selecione um ponto para abrir previsões locais e aproximar as ruas.` : "Carregando os dados meteorológicos globais."}</p>
                </div>
              </div>
              <div className="territory-layers">
                <div><i className="layer-dot report" /><span>Denúncias</span><b>{incidents.length}</b></div>
                <div><i className="layer-dot infra" /><span>Infraestrutura OSM</span><b>AO VIVO</b></div>
                <div><i className="layer-dot hazard" /><span>Calor aparente no foco</span><b>{weather?.alertLevel?.toUpperCase() ?? "LENDO"}</b></div>
              </div>
              <button className="territory-action" onClick={() => setFilterOpen(!filterOpen)}><Filter /> FILTRAR CAMADAS NO MAPA</button>
            </Panel>
            <Panel title="Últimas denúncias" eyebrow="ATUALIZAÇÕES DO TERRITÓRIO" className="latest-panel">
              <div className="incident-list">
                {isLoading ? <div className="empty-state">Sincronizando ocorrências...</div> : latest.length === 0 ? <div className="empty-state">Nenhuma denúncia registrada ainda.</div> : latest.map((post) => {
                  const tone = toneFor(post);
                  return <article className="incident-row" key={post.id}>
                    <div className={`incident-symbol ${tone}`}><IncidentIcon category={post.category} /></div>
                    <div className="incident-copy"><div><b>{post.title}</b><span className={`severity-tag ${tone}`}>{toneLabel[tone]}</span></div><p>{post.neighborhood ?? "Área sem identificação"} · {post.author}</p></div>
                    <ChevronRight className="incident-chevron" />
                  </article>;
                })}
              </div>
              <button className="see-all" onClick={() => window.location.href = "/comunidade"}>VER TODAS AS DENÚNCIAS <ChevronRight /></button>
            </Panel>
          </div>

          <div className="ops-center-column">
            <PlanetGlobe
              posts={allPosts}
              feedItems={liveFeed?.items ?? []}
              grid={globalGrid}
              hazards={globalHazards}
              hazardsError={hazardsError}
              onRetryHazards={() => refetchHazards()}
              vulnerabilities={globalVulnerabilities}
              enso={enso}
              focusedWeather={weather}
              climateOutlook={climateOutlook}
              climateOutlookLoading={climateOutlookLoading}
              climateOutlookError={climateOutlookError}
              onFocusChange={(nextFocus) => {
                setFocus(nextFocus);
                setFocusSelected(true);
              }}
            />
            <div className="timeline-panel">
              <div className="timeline-heading"><span>LINHA DO TEMPO DE RISCO</span><b>PRÓXIMAS 24H</b></div>
              <div className="timeline"><div className="timeline-line" /><div className="timeline-point current"><i />AGORA</div><div className="timeline-point"><i />+3H</div><div className="timeline-point"><i />+6H</div><div className="timeline-point warning"><i />+12H</div><div className="timeline-point"><i />+24H</div></div>
            </div>
            <section className="risk-tool-panel">
              <div className="risk-tool-heading"><div><span>RUA · FERRAMENTA DE TRIAGEM</span><h2>Sinais de risco observados</h2></div><span className="observed-badge">DADOS REAIS</span></div>
              <div className="risk-tool-body">
                <div className="risk-gauge"><div className="risk-gauge-ring" style={{ "--risk": `${Math.max(8, riskSignal)}%` } as React.CSSProperties}><b>{riskSignal}</b><span>índice</span></div><div><strong>{riskSignal >= 55 ? "Atenção necessária" : "Monitoramento normal"}</strong><p>Não é previsão oficial. É uma leitura dos relatos recebidos.</p></div></div>
                <div className="risk-sources"><span><i className="source-live" /> Denúncias do RUA <b>{allPosts.length}</b></span><span><i className="source-weather" /> Previsão 72h <b>{weather?.forecast?.some((day) => day.heatSignal || day.alertLevel === "alto" || day.alertLevel === "critico") ? "SINAL ELEVADO" : weather?.forecast ? "MONITORANDO" : "LENDO"}</b></span><span><i className="source-pending" /> ENSO · NOAA CPC <b>{enso ? `${enso.anomalyC > 0 ? "+" : ""}${enso.anomalyC.toFixed(2)}°C · ${enso.period}` : "CARREGANDO"}</b></span></div>
              </div>
            </section>
            <div className="stat-strip">
              <div><Activity /><b>{incidents.length}</b><span>DENÚNCIAS ATIVAS</span></div>
              <div><ShieldAlert /><b>{critical.length}</b><span>RISCO CRÍTICO</span></div>
              <div><CloudRain /><b>{weather?.temperature != null ? `${weather.temperature.toFixed(1)}°C` : "—"}</b><span>CLIMA · FOCO GLOBAL</span></div>
            </div>
          </div>

          <aside className="ops-right-column">
            <Panel title="Notificações ao vivo" eyebrow="SATÉLITE · RUA SIGNAL" className="notifications-panel">
              <div className="notification-list">
                 {latestLive.map((item, index) => {
                   const isBot = item.itemType === "bot";
                   const title = isBot ? item.title : item.conteudo;
                   const description = isBot ? `${item.sourceName} · ${item.message}` : `${item.autor} · publicação da comunidade`;
                   const tone = isBot && item.level === "critical" ? "red" : isBot && item.level === "high" ? "amber" : index === 0 ? "amber" : "green";
                   return <div className="notification-row" key={`${item.itemType}-${item.id}`}><span className={`notification-line ${tone}`} /><div><time>{isBot && item.kind !== "weather" ? "FONTE ATUALIZADA" : index === 0 ? "AGORA" : `${index * 8 + 4} MIN ATRÁS`}</time><b>{title}</b><p>{description.slice(0, 105)}{description.length > 105 ? "..." : ""}</p></div></div>;
                 })}
                 {!latestLive.length && <div className="empty-state">Aguardando novas atualizações.</div>}
              </div>
            </Panel>
            <Panel title="Condições do foco" eyebrow={`CLIMA · ${focusLabel}`} className="weather-panel">
              <div className="weather-main"><CloudRain /><div><b>{weather?.temperature != null ? `${weather.temperature.toFixed(1)}°C` : "—"}</b><span>{weather?.weatherDescription?.toUpperCase() ?? "SINCRONIZANDO"}</span></div><small>{(weather?.alertLevel ?? "normal").toUpperCase()}</small></div>
              <div className="weather-metrics"><span><Thermometer /> FOCO <b>{focusLabel}</b></span><span><CloudRain /> {weather?.source ?? "CLIMA"} <b>{weather?.updatedAt ? new Date(weather.updatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "LENDO"}</b></span></div>
              <div className="forecast-note"><ShieldAlert /> Previsão local para 3 dias. <b>Sinal de modelo; não é aviso oficial.</b></div>
            </Panel>
            <Panel title="Categorias monitoradas" eyebrow="FILTROS E AJUSTES" className="filters-panel">
              {["Infraestrutura", "Desastres naturais", "Segurança pública", "Saúde e proteção"].map((label, i) => <button className="filter-row" key={label}><i className={`filter-dot dot-${i}`} />{label}<span>{allPosts.filter((post) => (post.category ?? "").toLowerCase().includes(label.split(" ")[0].toLowerCase())).length}</span></button>)}
            </Panel>
            <button className="jarvis-card" onClick={() => window.dispatchEvent(new CustomEvent("openJarvis"))}><div className="jarvis-orb"><span /></div><div><b>JARVIS</b><p>Assistente de segurança urbana</p></div><ChevronRight /></button>
          </aside>
        </div>
        <CreditosEquipe />
      </main>
      <CreatePostDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
      <BottomNav />
      {filterOpen && <button className="filter-toast" onClick={() => setFilterOpen(false)}><X /> Filtros rápidos ativados · Todas as áreas</button>}
    </div>
  );
}