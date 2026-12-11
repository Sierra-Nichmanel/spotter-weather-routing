import { API_BASE_URL } from "./api";

import mapboxgl from "mapbox-gl";

export interface RouteCheckpoint {
  number: number;
  checkpoint_number: number;
  distance_miles: number;
  coordinates: [number, number];
  elapsed_seconds: number;
  arrival_at: string;
}

export interface RouteOption {
  route_id: string;
  route_number: number;
  distance_miles: number;
  duration_seconds: number;
  duration_hours: number;
  estimated_arrival: string;
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
  checkpoints: RouteCheckpoint[];
}

export interface RouteResponse {
  origin: {
    name: string;
    coordinates: [number, number];
  };
  destination: {
    name: string;
    coordinates: [number, number];
  };
  departure_time: string;
  load_weight_lb: number;
  checkpoint_interval_miles: number;
  routes: RouteOption[];
}

export async function generateRoutes(payload: {
  origin: string;
  destination: string;
  departure_time: string;
  load_weight_lb: number;
  checkpoint_interval_miles: number;
}): Promise<RouteResponse> {
  const response = await fetch(`${API_BASE_URL}/routing/generate/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message ||
        result.errors?.origin?.[0] ||
        result.errors?.destination?.[0] ||
        "Unable to generate routes.",
    );
  }

  return result.data;
}

export function drawRoutesOnMap(
  map: mapboxgl.Map,
  routes: RouteOption[],
  selectedRouteId: string,
) {
  const routeFeatures = routes.map((route) => ({
    type: "Feature" as const,
    properties: {
      route_id: route.route_id,
      route_number: route.route_number,
    },
    geometry: route.geometry,
  }));

  const selectedRoute = routes.find(
    (route) => route.route_id === selectedRouteId,
  );

  const checkpointFeatures = (selectedRoute?.checkpoints || []).map(
    (checkpoint) => ({
      type: "Feature" as const,
      properties: {
        checkpoint_number: checkpoint.checkpoint_number,
        distance_miles: checkpoint.distance_miles,
        arrival_at: checkpoint.arrival_at,
      },
      geometry: {
        type: "Point" as const,
        coordinates: checkpoint.coordinates,
      },
    }),
  );

  const routeData = {
    type: "FeatureCollection" as const,
    features: routeFeatures,
  };

  const checkpointData = {
    type: "FeatureCollection" as const,
    features: checkpointFeatures,
  };

  if (map.getSource("spotter-routes")) {
    (map.getSource("spotter-routes") as mapboxgl.GeoJSONSource).setData(
      routeData,
    );
  } else {
    map.addSource("spotter-routes", {
      type: "geojson",
      data: routeData,
    });

    map.addLayer({
      id: "spotter-route-lines",
      type: "line",
      source: "spotter-routes",
      layout: {
        "line-join": "round",
        "line-cap": "round",
      },
      paint: {
        "line-color": [
          "match",
          ["get", "route_number"],
          1,
          "#38bdf8",
          2,
          "#a78bfa",
          3,
          "#f59e0b",
          "#94a3b8",
        ],
        "line-width": [
          "case",
          ["==", ["get", "route_id"], selectedRouteId],
          7,
          3,
        ],
        "line-opacity": [
          "case",
          ["==", ["get", "route_id"], selectedRouteId],
          1,
          0.45,
        ],
      },
    });
  }

  // Update the selected route's visual emphasis.
  if (map.getLayer("spotter-route-lines")) {
    map.setPaintProperty("spotter-route-lines", "line-width", [
      "case",
      ["==", ["get", "route_id"], selectedRouteId],
      7,
      3,
    ]);

    map.setPaintProperty("spotter-route-lines", "line-opacity", [
      "case",
      ["==", ["get", "route_id"], selectedRouteId],
      1,
      0.45,
    ]);
  }

  if (map.getSource("spotter-checkpoints")) {
    (map.getSource("spotter-checkpoints") as mapboxgl.GeoJSONSource).setData(
      checkpointData,
    );
  } else {
    map.addSource("spotter-checkpoints", {
      type: "geojson",
      data: checkpointData,
    });

    map.addLayer({
      id: "spotter-checkpoint-points",
      type: "circle",
      source: "spotter-checkpoints",
      paint: {
        "circle-radius": 5,
        "circle-color": "#ffffff",
        "circle-stroke-color": "#0284c7",
        "circle-stroke-width": 2,
      },
    });
  }

  // Fit the map around all available route geometries.
  const bounds = new mapboxgl.LngLatBounds();
  let hasValidCoordinates = false;

  routes.forEach((route) => {
    const coordinates = route.geometry?.coordinates;

    if (!Array.isArray(coordinates)) return;

    coordinates.forEach((coordinate) => {
      if (
        Array.isArray(coordinate) &&
        coordinate.length >= 2 &&
        Number.isFinite(coordinate[0]) &&
        Number.isFinite(coordinate[1])
      ) {
        bounds.extend(coordinate as [number, number]);
        hasValidCoordinates = true;
      }
    });
  });

  if (hasValidCoordinates && !bounds.isEmpty()) {
    map.fitBounds(bounds, {
      padding: 65,
      maxZoom: 10,
      duration: 1200,
    });
  }
}
