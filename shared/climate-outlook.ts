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
