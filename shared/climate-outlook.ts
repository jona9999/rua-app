/**
 * EXPLICAÇÃO DIDÁTICA — shared/climate-outlook.ts
 * O que é: Tipos compartilhados frontend/backend da perspectiva climática.
 * ⚠️ CUIDADO: mudar tipo exige mudar os dois lados.
 * Guia completo: EXPLICACAO-COMPLETA.txt na raiz do projeto.
 * Criado por Jon (@jonqls) — R.U.A. Rede Urbana de Ação.
 */
export interface ClimateOutlookPeriod {
  startDate: string;
  endDate: string;
  medianTemperatureC: number;
  temperatureP10C: number;
  temperatureP90C: number;
  medianPrecipitationMm: number;
  precipitationP10Mm: number;
  precipitationP90Mm: number;
  aboveNormalTemperatureMembersPct: number | null;
  belowNormalPrecipitationMembersPct: number | null;
  climatologyTemperatureC: number | null;
  climatologyPrecipitationMm: number | null;
  climatologyYears: number;
}

export interface ClimateOutlook {
  latitude: number;
  longitude: number;
  locationName: string;
  source: string;
  sourceUrl: string;
  climatologySourceUrl: string;
  updatedAt: string;
  ensembleMembers: number;
  climatologyYears: number;
  summary: {
    medianTemperatureC: number;
    medianPrecipitationMm: number;
    aboveNormalTemperatureMembersPct: number | null;
    belowNormalPrecipitationMembersPct: number | null;
    climatologyTemperatureC: number | null;
    climatologyPrecipitationMm: number | null;
  };
  periods: ClimateOutlookPeriod[];
}
