/**
 * EXPLICAÇÃO DIDÁTICA — ClimaLocalMuse.tsx
 * Clima real por localização (Open-Meteo/GFS) + mensagem pronta com link +
 * botão "Adicionar a R.U.A. ao Muse" (compartilha convite; a outra pessoa
 * aceita no Muse dela — sem consentimento/API oficial, nenhum envio é fingido).
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";

export const RUA_LINK = "https://rua-x9z2.onrender.com";
export const CONVITE_MUSE = `Adiciona a R.U.A. — Rede Urbana de Ação ao meu Muse: quando houver alerta de clima, desastre ou risco perto de mim, me avisa com os dados reais (temperatura, chuva, fonte e hora) e manda o link ${RUA_LINK} pra eu abrir o globo e o feed. Só com meu consentimento, sem inventar dado.`;

export function BotaoMuse() {
  const [msg, setMsg] = useState("");
  const agir = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: "R.U.A. no Muse", text: CONVITE_MUSE, url: RUA_LINK }); setMsg("Convite compartilhado — a pessoa cola/aceita no Muse dela."); }
      else { await navigator.clipboard.writeText(CONVITE_MUSE); setMsg("Convite copiado — cola no Muse da pessoa (ela aceita lá)."); }
    } catch { /* cancelado */ }
  };
  return (
    <div>
      <button type="button" onClick={agir} style={{ minHeight: 48, padding: "10px 16px", borderRadius: 12, border: "1px solid #22d3ee", background: "rgba(8,145,178,.25)", color: "inherit", fontWeight: 700 }}>
        Adicionar a R.U.A. ao Muse de outra pessoa
      </button>
      <p style={{ opacity: .85 }}>O botão compartilha o convite com o link. O Muse da outra pessoa só passa a mandar alertas se ela aceitar lá — sincronização sem consentimento não existe, e a gente não finge envio.</p>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}

type Clima = any;
export default function ClimaLocal() {
  const [clima, setClima] = useState<Clima>(null);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const local = (() => { try { return JSON.parse(localStorage.getItem("rua-local-feed") ?? "null"); } catch { return null; } })();
  useEffect(() => {
    const url = local ? `/api/weather?lat=${local.lat}&lng=${local.lng}&name=${encodeURIComponent(local.nome ?? "Seu local")}` : "/api/weather";
    fetch(url, { credentials: "include" }).then((r) => r.ok ? r.json() : Promise.reject()).then(setClima).catch(() => setErro("Clima indisponível agora — tenta de novo em instantes."));
  }, []);
  if (erro) return <section aria-label="Clima local"><h2>Clima do seu local</h2><p>{erro}</p></section>;
  if (!clima) return <section aria-label="Clima local"><h2>Clima do seu local</h2><p>Buscando dados reais…</p></section>;
  const real = clima.source === "Open-Meteo";
  const dias = (clima.forecast ?? []).map((d: any) => `${new Date(d.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}: ${d.description}, ${d.temperatureMin != null ? d.temperatureMin.toFixed(0) + "–" : ""}${d.temperatureMax?.toFixed(0)}°C, chuva ${d.precipitationProbability}% (${d.precipitationSum.toFixed(1)}mm)${d.windMax != null ? `, vento até ${d.windMax.toFixed(0)}km/h` : ""}`).join("\n");
  const mensagem = `🌍 R.U.A. — clima em ${clima.locationName}\nAgora: ${clima.weatherDescription}, ${clima.temperature.toFixed(1)}°C (sensação ${clima.apparentTemperature?.toFixed(1) ?? "—"}°C), chuva ${clima.precipitation}mm, vento ${clima.windspeed.toFixed(0)}km/h, umidade ${clima.humidity}%.\nPrevisão:\n${dias}\n${clima.alertTitle ? `Alerta: ${clima.alertTitle} — ${clima.alertMessage}\n` : ""}Fonte: ${clima.source} (modelo GFS/NOAA), atualizado ${new Date(clima.updatedAt).toLocaleString("pt-BR")}. Não é alerta oficial — Defesa Civil 199.\nAbre a R.U.A.: ${RUA_LINK}`;
  const compartilhar = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Clima R.U.A.", text: mensagem, url: RUA_LINK });
      else { await navigator.clipboard.writeText(mensagem); setCopiado(true); }
    } catch { /* cancelado */ }
  };
  return (
    <section aria-label="Clima local" style={{ border: "1px solid rgba(56,189,248,.5)", borderRadius: 16, padding: 16, margin: "12px 0" }}>
      <h2>Clima do seu local — {clima.locationName}</h2>
      <p><b>{clima.temperature.toFixed(1)}°C</b> · {clima.weatherDescription} · sensação {clima.apparentTemperature?.toFixed(1) ?? "—"}°C · chuva {clima.precipitation}mm · vento {clima.windspeed.toFixed(0)} km/h · umidade {clima.humidity}%</p>
      {clima.alertTitle && <p role="alert"><b>{clima.alertTitle}</b> — {clima.alertMessage}</p>}
      <ul>{(clima.forecast ?? []).map((d: any) => (
        <li key={d.date}>{new Date(d.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}: {d.description}, {d.temperatureMin != null ? `${d.temperatureMin.toFixed(1)}–` : ""}{d.temperatureMax?.toFixed(1)}°C, chuva {d.precipitationProbability}% ({d.precipitationSum.toFixed(1)}mm){d.windMax != null ? `, vento até ${d.windMax.toFixed(0)} km/h` : ""}</li>
      ))}</ul>
      <p style={{ opacity: .85 }}>{real ? "Dados reais Open-Meteo (modelo GFS/NOAA)" : "Fonte de contingência — dado não confirmado"} · atualizado {new Date(clima.updatedAt).toLocaleString("pt-BR")} · não é alerta oficial (Defesa Civil 199). Desastres do mundo estão na aba Desastres e no globo.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={compartilhar} style={{ minHeight: 48, padding: "10px 16px", borderRadius: 12, fontWeight: 700 }}>Enviar clima + link (WhatsApp/Instagram/Facebook)</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noreferrer" style={{ minHeight: 48, display: "inline-flex", alignItems: "center", padding: "10px 16px" }}>WhatsApp</a>
      </div>
      {copiado && <p role="status">Mensagem copiada — cola onde quiser.</p>}
      <BotaoMuse />
    </section>
  );
}
