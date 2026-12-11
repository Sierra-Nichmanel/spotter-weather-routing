import { API_BASE_URL } from "./api";
import type { RouteOption } from "./routing";
import type { WeatherAnalysisResponse } from "../types/weather";

export async function analyzeWeather(
  generatedRoutes: RouteOption[],
  departureTime: string,
  loadWeight: number,
): Promise<WeatherAnalysisResponse> {
  const routesForWeather = generatedRoutes.map((route) => ({
    route_id: route.route_id,
    route_number: route.route_number,
    distance_miles: route.distance_miles,
    duration_seconds: route.duration_seconds,
    geometry: route.geometry,

    checkpoints: route.checkpoints.map((checkpoint, index) => ({
      number: checkpoint.number ?? checkpoint.checkpoint_number ?? index + 1,
      distance_miles: checkpoint.distance_miles,
      coordinates: checkpoint.coordinates,
      elapsed_seconds: checkpoint.elapsed_seconds,
      arrival_at: checkpoint.arrival_at,
    })),
  }));

  const response = await fetch(`${API_BASE_URL}/weather/analyze/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      departure_time: departureTime,
      load_weight_lb: loadWeight,
      routes: routesForWeather,
    }),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.detail ||
        result.error ||
        result.message ||
        "Weather analysis failed. Please try again.",
    );
  }

  if (!result.success || !result.data) {
    throw new Error(
      result.message || "The weather service returned an invalid response.",
    );
  }

  const data = result.data as WeatherAnalysisResponse;

  return {
    ...data,
    routes: data.routes.map((route) => ({
      ...route,
      duration_hours:
        route.duration_hours ?? Number(route.duration_seconds) / 3600,
    })),
  };
}
