import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { generateRoutes, type RouteOption } from "../services/routing";

import { analyzeWeather } from "../services/weather";

import type { AnalyzedRoute } from "../types/weather";

export interface JourneyFormData {
  origin: string;
  destination: string;
  departureTime: string;
  loadWeight: string;
  checkpointInterval: number;
}

interface JourneyContextValue {
  formData: JourneyFormData;
  setFormData: React.Dispatch<React.SetStateAction<JourneyFormData>>;

  routes: AnalyzedRoute[];
  selectedRouteId: string | null;
  recommendedRouteId: string | null;

  isGenerating: boolean;
  weatherReady: boolean;
  routeError: string | null;

  forecastHour: number;
  setForecastHour: React.Dispatch<React.SetStateAction<number>>;

  setSelectedRouteId: (id: string) => void;
  planJourney: () => Promise<void>;
  clearJourney: () => void;
}

const JourneyContext = createContext<JourneyContextValue | undefined>(
  undefined,
);

const initialFormData: JourneyFormData = {
  origin: "Chicago, Illinois",
  destination: "Dallas, Texas",
  departureTime: "",
  loadWeight: "25000",
  checkpointInterval: 25,
};

export function JourneyProvider({ children }: { children: ReactNode }) {
  const [formData, setFormData] = useState<JourneyFormData>(initialFormData);

  const [routes, setRoutes] = useState<AnalyzedRoute[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [recommendedRouteId, setRecommendedRouteId] = useState<string | null>(
    null,
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [weatherReady, setWeatherReady] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [forecastHour, setForecastHour] = useState(0);

  const planJourney = useCallback(async () => {
    if (!formData.origin.trim() || !formData.destination.trim()) {
      setRouteError("Please enter both an origin and destination.");
      return;
    }

    if (
      formData.origin.trim().toLowerCase() ===
      formData.destination.trim().toLowerCase()
    ) {
      setRouteError("Origin and destination must be different.");
      return;
    }

    const weight = Number(formData.loadWeight);

    if (!Number.isFinite(weight) || weight <= 0) {
      setRouteError("Please enter a valid load weight greater than zero.");
      return;
    }

    if (!formData.departureTime) {
      setRouteError("Please select a departure date and time.");
      return;
    }

    setIsGenerating(true);
    setRouteError(null);
    setWeatherReady(false);
    setRoutes([]);
    setSelectedRouteId(null);
    setRecommendedRouteId(null);
    setForecastHour(0);

    try {
      const generated = await generateRoutes({
        origin: formData.origin.trim(),
        destination: formData.destination.trim(),
        departure_time: new Date(formData.departureTime).toISOString(),
        load_weight_lb: weight,
        checkpoint_interval_miles: formData.checkpointInterval,
      });

      if (!generated.routes?.length) {
        throw new Error("No alternative routes were returned.");
      }

      const weather = await analyzeWeather(
        generated.routes as RouteOption[],
        new Date(formData.departureTime).toISOString(),
        weight,
      );

      if (!weather.routes?.length) {
        throw new Error("Weather analysis returned no route results.");
      }

      setRoutes(weather.routes);
      setRecommendedRouteId(weather.recommended_route_id);

      const initialSelection =
        weather.recommended_route_id ?? weather.routes[0].route_id;

      setSelectedRouteId(initialSelection);
      setWeatherReady(true);
    } catch (error) {
      console.error("Journey planning failed:", error);

      setRouteError(
        error instanceof Error
          ? error.message
          : "Unable to generate routes and analyze weather.",
      );
    } finally {
      setIsGenerating(false);
    }
  }, [formData]);

  const clearJourney = useCallback(() => {
    setRoutes([]);
    setSelectedRouteId(null);
    setRecommendedRouteId(null);
    setWeatherReady(false);
    setRouteError(null);
    setForecastHour(0);
  }, []);

  const value = useMemo(
    () => ({
      formData,
      setFormData,
      routes,
      selectedRouteId,
      recommendedRouteId,
      isGenerating,
      weatherReady,
      routeError,
      forecastHour,
      setForecastHour,
      setSelectedRouteId,
      planJourney,
      clearJourney,
    }),
    [
      formData,
      routes,
      selectedRouteId,
      recommendedRouteId,
      isGenerating,
      weatherReady,
      routeError,
      forecastHour,
      planJourney,
      clearJourney,
    ],
  );

  return (
    <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>
  );
}

export function useJourney() {
  const context = useContext(JourneyContext);

  if (!context) {
    throw new Error("useJourney must be used inside a JourneyProvider.");
  }

  return context;
}
