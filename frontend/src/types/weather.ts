import type { RouteOption } from "../services/routing";

export type RiskLevel = "Low" | "Moderate" | "High" | "Severe" | "No Travel";

export interface WeatherConditions {
  wind_mph?: number;
  rain_inches_per_hour?: number;
  snow_inches_per_hour?: number;
}

export interface RiskSummary {
  severe_miles?: number;
  high_miles?: number;
  no_travel_miles?: number;
  average_risk?: number;
  forecast_coverage_percent?: number;
  analyzed_miles?: number;
}


export type WeatherCheckpoint = RouteOption["checkpoints"][number] & {
  weather?: WeatherConditions | null;
  forecast_available?: boolean;
  risk_level?: RiskLevel | "Unavailable";
  risk_score?: number | null;
  segment_miles?: number;
  is_no_travel?: boolean;
};


export type AnalyzedRoute = Omit<RouteOption, "checkpoints"> & {
  checkpoints: WeatherCheckpoint[];
  risk_summary?: RiskSummary;
};

export interface WeatherAnalysisResponse {
  routes: AnalyzedRoute[];
  recommended_route_id: string | null;
}
