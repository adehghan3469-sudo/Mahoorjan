export type OperationCategory =
  | 'planting'
  | 'spraying'
  | 'fertilizing'
  | 'biostimulant'
  | 'irrigation'
  | 'other';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface UserProfile {
  id: string;
  name: string;
  identifier: string; // phone or email
  officeRole?: string;
  createdAt: string;
}

export interface Farm {
  id: string;
  ownerId: string;
  name: string;
  region: string;
  cropType: string;
  cultivar: string;
  irrigationType: string;
  plantingDate: string; // YYYY-MM-DD (Gregorian ISO)
  polygon: LatLngPoint[];
  centroid: LatLngPoint;
  areaHectares: number;
  perimeterMeters: number;
  createdAt: string;
  updatedAt: string;
}

export interface FarmOperation {
  id: string;
  farmId: string;
  ownerId: string;
  type: OperationCategory;
  title: string;
  materialName: string;
  dosage: string;
  performedAt: string; // YYYY-MM-DD (Gregorian ISO)
  notes: string;
  createdAt: string;
}

export interface HourlySprayingSlot {
  time: string;
  hourLabel: string;
  temp: number;
  humidity: number;
  windSpeed: number;
  precipProb: number;
  status: 'optimal' | 'caution' | 'unsafe';
}

export interface DailyAgroForecast {
  date: string; // YYYY-MM-DD
  tempMax: number;
  tempMin: number;
  precipSum: number;
  precipProbMax: number;
  windSpeedMax: number;
  et0: number;
  gdd: number;
  soilTemp6cm: number;
  soilMoistureTop: number;
  solarRadiation: number;
  weatherCode: number;
  sprayStatus: 'optimal' | 'caution' | 'unsafe';
}

export interface AgroWeatherData {
  location: {
    lat: number;
    lng: number;
    elevation?: number;
  };
  fetchedAt: string;
  current: {
    temperature: number;
    humidity: number;
    dewPoint: number;
    windSpeed: number;
    windGusts: number;
    windDirection: number;
    precipitation: number;
    solarRadiation: number;
    soilTemp0cm: number;
    soilTemp6cm: number;
    soilTemp18cm: number;
    soilMoisture0_1: number;
    soilMoisture1_3: number;
    soilMoisture3_9: number;
    weatherCode: number;
    et0Today: number;
  };
  advisories: {
    sprayingStatus: 'optimal' | 'caution' | 'unsafe';
    sprayingReason: string;
    frostRisk: boolean;
    heatStressRisk: boolean;
    irrigationNeedMm: number;
    cumulativeGdd: number;
    baseTempC: number;
  };
  hourlySpraying: HourlySprayingSlot[];
  daily: DailyAgroForecast[];
}

export interface NdviTimelinePoint {
  date: string; // YYYY-MM-DD
  meanNdvi: number;
  minNdvi: number;
  maxNdvi: number;
  cloudCover: number;
  soilMoistureIndex: number;
  operationIds: string[];
}

export interface NdviGridCell {
  lat: number;
  lng: number;
  latStep: number;
  lngStep: number;
  ndvi: number;
}

export interface OperationImpactSummary {
  operationId: string;
  title: string;
  type: OperationCategory;
  performedAt: string;
  materialName: string;
  ndviBefore: number;
  ndviAfter: number;
  delta: number;
  percentChange: number;
  verdict: 'positive' | 'neutral' | 'declining';
  summaryText: string;
}

export interface NdviAnalysisResult {
  farmId: string;
  satelliteSource: string;
  resolutionMeters: number;
  timeline: NdviTimelinePoint[];
  selectedDate: string;
  gridCells: NdviGridCell[];
  operationImpacts: OperationImpactSummary[];
  currentMeanNdvi: number;
  uniformityScore: number;
}
