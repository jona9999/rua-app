/**
 * EXPLICAÇÃO DIDÁTICA — client/src/lib/tempo.ts
 * O que é: Fuso horário e formato de hora escolhidos pela pessoa.
 * ✅ PODE ALTERAR formatos.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
import { useEffect, useState } from "react";

/** Horário configurável pela pessoa: automático (aparelho) ou fuso manual.
 *  Padrão do protótipo: America/Bahia. UTC só como detalhe técnico. */
export const FUSO_PADRAO = "America/Bahia";
const CHAVE = "rua-tempo-v1";

export const FUSOS_BRASIL = [
  { id: "America/Bahia", rotulo: "Bahia (Salvador)" },
  { id: "America/Sao_Paulo", rotulo: "São Paulo / Brasília" },
  { id: "America/Fortaleza", rotulo: "Fortaleza" },
  { id: "America/Recife", rotulo: "Recife" },
  { id: "America/Manaus", rotulo: "Manaus" },
  { id: "America/Cuiaba", rotulo: "Cuiabá" },
  { id: "America/Porto_Velho", rotulo: "Porto Velho" },
  { id: "America/Rio_Branco", rotulo: "Rio Branco (Acre)" },
  { id: "America/Noronha", rotulo: "Fernando de Noronha" },
  { id: "UTC", rotulo: "UTC (técnico)" },
] as const;

export type ConfigTempo = { modo: "manual" | "automatico"; fuso: string; formato: "24h" | "12h" };
export const CONFIG_TEMPO_PADRAO: ConfigTempo = { modo: "manual", fuso: FUSO_PADRAO, formato: "24h" };

export function lerConfigTempo(): ConfigTempo {
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    if (!bruto) return CONFIG_TEMPO_PADRAO;
    return { ...CONFIG_TEMPO_PADRAO, ...(JSON.parse(bruto) as Partial<ConfigTempo>) };
  } catch { return CONFIG_TEMPO_PADRAO; }
}

export function salvarConfigTempo(config: ConfigTempo) {
  try { window.localStorage.setItem(CHAVE, JSON.stringify(config)); } catch { /* sem persistência */ }
  window.dispatchEvent(new CustomEvent("ruaTempo", { detail: config }));
}

export function fusoAtual(config = lerConfigTempo()): string {
  if (config.modo === "automatico") {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || FUSO_PADRAO;
  }
  return config.fuso || FUSO_PADRAO;
}

export function rotuloFuso(config = lerConfigTempo()): string {
  const fuso = fusoAtual(config);
  const achado = FUSOS_BRASIL.find((f) => f.id === fuso);
  if (achado) return achado.rotulo.split(" (")[0];
  return fuso.replace("America/", "").replace(/_/g, " ");
}

/** Re-renderiza o componente quando a pessoa muda o horário nas configurações. */
export function useTempo(): ConfigTempo {
  const [config, setConfig] = useState<ConfigTempo>(() => lerConfigTempo());
  useEffect(() => {
    const aoMudar = () => setConfig(lerConfigTempo());
    window.addEventListener("ruaTempo", aoMudar);
    return () => window.removeEventListener("ruaTempo", aoMudar);
  }, []);
  return config;
}

function paraData(valor?: string | null): Date | null {
  if (!valor) return null;
  const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(valor) ? `${valor}Z` : valor;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function horaLocal(valor?: string | null, config = lerConfigTempo()): string {
  const d = paraData(valor);
  if (!d) return "—";
  return d.toLocaleTimeString("pt-BR", {
    hour: "2-digit", minute: "2-digit", hour12: config.formato === "12h", timeZone: fusoAtual(config),
  });
}

export function dataHoraLocal(valor?: string | null, config = lerConfigTempo()): string {
  const d = paraData(valor);
  if (!d) return "—";
  return d.toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
    hour12: config.formato === "12h", timeZone: fusoAtual(config),
  });
}

export function idadeRelativa(valor?: string | null): string {
  const d = paraData(valor);
  if (!d) return "";
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h${min % 60 ? ` ${min % 60}min` : ""}`;
  return `há ${Math.floor(h / 24)}d`;
}

export function atualizadoAs(valor?: string | null, config = lerConfigTempo()): string {
  const d = paraData(valor);
  if (!d) return "atualização desconhecida";
  const utc = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return `atualizado às ${horaLocal(valor, config)} (${rotuloFuso(config)}) · ${idadeRelativa(valor)} · modelo ${utc} UTC`;
}

export function agoraFormatado(config = lerConfigTempo()): string {
  return horaLocal(new Date().toISOString(), config);
}
