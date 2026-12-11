/* ============================================================
   1. IMPORTS
============================================================ */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import mapboxgl from "mapbox-gl";

import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route as RouterRoute,
  Routes,
} from "react-router-dom";

import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  Clock3,
  Cloud,
  CloudRain,
  Gauge,
  Layers3,
  MapPin,
  Menu,
  Navigation,
  RefreshCw,
  Route,
  ShieldCheck,
  Snowflake,
  Truck,
  Wind,
  X,
} from "lucide-react";

import {
  JourneyProvider,
  useJourney,
} from "./context/JourneyContext";

import type {
  AnalyzedRoute,
  RiskLevel,
  WeatherCheckpoint,
  WeatherConditions,
} from "./types/weather";

import { drawRoutesOnMap } from "./services/routing";
/* ============================================================
   2. CONFIGURATION AND TYPES
============================================================ */

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;

const RISK_COLORS: Record<RiskLevel, string> = {
  Low: "#10b981",
  Moderate: "#f59e0b",
  High: "#f97316",
  Severe: "#f43f5e",
  "No Travel": "#991b1b",
};

const RISK_BADGE_CLASSES: Record<RiskLevel, string> = {
  Low: "bg-emerald-100 text-emerald-700",
  Moderate: "bg-amber-100 text-amber-700",
  High: "bg-orange-100 text-orange-700",
  Severe: "bg-rose-100 text-rose-700",
  "No Travel": "bg-red-100 text-red-800",
};

/* ============================================================
   3. HELPER FUNCTIONS
============================================================ */

function formatDate(value?: string): string {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unavailable";

  return date.toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getRiskLevel(value?: string): RiskLevel {
  const normalized = (value || "Low").toLowerCase().trim();

  switch (normalized) {
    case "moderate":
      return "Moderate";
    case "high":
      return "High";
    case "severe":
      return "Severe";
    case "no travel":
      return "No Travel";
    default:
      return "Low";
  }
}

function getRiskColor(level?: string): string {
  return RISK_COLORS[getRiskLevel(level)];
}

function getAverageRiskLabel(score?: number): string {
  if (score === undefined || score === null) return "Unavailable";

  if (score >= 3.5) return "Severe";
  if (score >= 2.5) return "High";
  if (score >= 1.5) return "Moderate";

  return "Low";
}

function getCheckpointWeather(
  checkpoint?: WeatherCheckpoint,
): WeatherConditions {
  return checkpoint?.weather || {};
}


/* ============================================================
   SHARED RESPONSIVE NAVIGATION
============================================================ */

function ResponsiveSidebar() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const navigationLinks = (
    <nav className="px-4 py-7">
      <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
        Workspace
      </p>

      <NavLink
        to="/routes"
        onClick={() => setIsOpen(false)}
        className={({ isActive }) =>
          `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${isActive
            ? "bg-sky-500/15 text-sky-400"
            : "text-slate-400 hover:bg-white/5 hover:text-white"
          }`
        }
      >
        <Route size={18} />
        Route Planner
      </NavLink>

      <NavLink
        to="/weather"
        onClick={() => setIsOpen(false)}
        className={({ isActive }) =>
          `mt-2 flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${isActive
            ? "bg-sky-500/15 text-sky-400"
            : "text-slate-400 hover:bg-white/5 hover:text-white"
          }`
        }
      >
        <Cloud size={18} />
        Weather Intelligence
      </NavLink>

      <NavLink
        to="/analytics"
        onClick={() => setIsOpen(false)}
        className={({ isActive }) =>
          `mt-2 flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${isActive
            ? "bg-sky-500/15 text-sky-400"
            : "text-slate-400 hover:bg-white/5 hover:text-white"
          }`
        }
      >
        <Activity size={18} />
        Route Analytics
      </NavLink>
    </nav>
  );

  const sidebarContent = (
    <>
      <div className="border-b border-white/10 px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500">
            <Truck size={22} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">Spotter</h1>
            <p className="text-[11px] tracking-wider text-slate-400">
              INTELLIGENT ROUTING
            </p>
          </div>
        </div>
      </div>

      {navigationLinks}

      <div className="mt-auto border-t border-white/10 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-700">
            <Truck size={17} />
          </div>
          <div>
            <p className="text-sm font-medium">Fleet Operator</p>
            <p className="text-xs text-slate-500">Routing workspace</p>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Persistent desktop navigation */}
      <aside className="hidden w-[250px] shrink-0 flex-col bg-[#111827] text-white lg:flex">
        {sidebarContent}
      </aside>

      {/* Mobile menu trigger */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={isOpen}
        className="fixed left-4 top-[18px] z-40 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 lg:hidden"
      >
        <Menu size={21} />
      </button>

      {/* Mobile drawer and backdrop */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-slate-950/60 backdrop-blur-[2px]"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Main navigation"
            className="absolute inset-y-0 left-0 flex w-[min(290px,85vw)] flex-col bg-[#111827] text-white shadow-2xl animate-in slide-in-from-left duration-200"
          >
            {sidebarContent}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X size={20} />
            </button>
          </aside>
        </div>
      )}
    </>
  );
}

/* ============================================================
   4. MAIN APPLICATION
============================================================ */

function PlannerDashboard() {
  /* ----------------------------------------------------------
     4A. MAP REFERENCES
  ---------------------------------------------------------- */

  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);

  const checkpointMarkersRef = useRef<mapboxgl.Marker[]>([]);

  /* ----------------------------------------------------------
   4B. SHARED JOURNEY STATE
---------------------------------------------------------- */

  const {
    formData,
    setFormData,
    routes,
    selectedRouteId,
    recommendedRouteId,
    isGenerating,
    routeError,
    weatherReady,
    forecastHour,
    setForecastHour,
    setSelectedRouteId,
    planJourney,
  } = useJourney();

  /* ----------------------------------------------------------
     4C. LOCAL MAP STATE
  ---------------------------------------------------------- */

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  /* ----------------------------------------------------------
     4E. SELECTED ROUTE AND CHECKPOINT DERIVED DATA
  ---------------------------------------------------------- */

  const selectedRoute = useMemo(
    () => routes.find((route) => route.route_id === selectedRouteId),
    [routes, selectedRouteId],
  );

  const selectedCheckpoints = selectedRoute?.checkpoints || [];

  const nearestCheckpoint = useMemo(() => {
    if (!selectedCheckpoints.length) return undefined;

    return selectedCheckpoints.reduce((closest, checkpoint) => {
      const currentDifference = Math.abs(
        checkpoint.elapsed_seconds / 3600 - forecastHour,
      );

      const closestDifference = Math.abs(
        closest.elapsed_seconds / 3600 - forecastHour,
      );

      return currentDifference < closestDifference ? checkpoint : closest;
    });
  }, [selectedCheckpoints, forecastHour]);

  const selectedRiskSummary = selectedRoute?.risk_summary;

  const recommendation = routes.find(
    (route) => route.route_id === recommendedRouteId,
  );

  /* ============================================================
     5. MAP INITIALIZATION
  ============================================================ */

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    if (!MAPBOX_TOKEN) {
      setMapError(
        "Mapbox token is missing. Configure VITE_MAPBOX_ACCESS_TOKEN in frontend/.env.",
      );
      return;
    }

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/navigation-night-v1",
      center: [-98.5795, 39.8283],
      zoom: 3.5,
      projection: "mercator",
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    map.addControl(new mapboxgl.FullscreenControl(), "top-right");

    map.on("load", () => {
      map.resize();
      setMapReady(true);
      setMapError("");
    });

    map.on("error", (event) => {
      console.error("Mapbox error:", event.error);

      setMapError(event.error?.message || "An unknown Mapbox error occurred.");
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });

    if (mapContainer.current.parentElement) {
      resizeObserver.observe(mapContainer.current.parentElement);
    }

    return () => {
      resizeObserver.disconnect();

      checkpointMarkersRef.current.forEach((marker) => marker.remove());
      checkpointMarkersRef.current = [];

      map.remove();
      mapRef.current = null;
    };
  }, []);

  /* ============================================================
     6. CHECKPOINT MAP MARKERS
  ============================================================ */

  const drawCheckpointMarkers = useCallback((route: AnalyzedRoute) => {
    const map = mapRef.current;

    if (!map) return;

    checkpointMarkersRef.current.forEach((marker) => marker.remove());
    checkpointMarkersRef.current = [];

    route.checkpoints.forEach((checkpoint, index) => {
      if (!checkpoint.coordinates) return;

      const [longitude, latitude] = checkpoint.coordinates;

      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
        return;
      }

      const level = getRiskLevel(checkpoint.risk_level);

      const markerElement = document.createElement("div");

      markerElement.style.width = "13px";
      markerElement.style.height = "13px";
      markerElement.style.borderRadius = "50%";
      markerElement.style.backgroundColor = getRiskColor(level);
      markerElement.style.border = "2px solid white";
      markerElement.style.boxShadow = "0 1px 8px rgba(0,0,0,0.5)";
      markerElement.style.cursor = "pointer";

      const popup = new mapboxgl.Popup({
        offset: 12,
        closeButton: false,
      }).setHTML(`
        <div style="font-family:Arial,sans-serif;min-width:180px;padding:3px">
          <strong>Checkpoint ${checkpoint.number ?? index + 1}</strong>
          <p style="margin:6px 0">Distance: ${checkpoint.distance_miles.toFixed(1)} miles</p>
          <p style="margin:6px 0">Risk: <strong>${level}</strong></p>
          <p style="margin:6px 0">Wind: ${(checkpoint.weather?.wind_mph ?? 0).toFixed(1)} mph</p>
          <p style="margin:6px 0">Rain: ${(checkpoint.weather?.rain_inches_per_hour ?? 0).toFixed(3)} in/hr</p>
          <p style="margin:6px 0">Snow: ${(checkpoint.weather?.snow_inches_per_hour ?? 0).toFixed(3)} in/hr</p>
        </div>
      `);

      const marker = new mapboxgl.Marker({
        element: markerElement,
      })
        .setLngLat([longitude, latitude])
        .setPopup(popup)
        .addTo(map);

      checkpointMarkersRef.current.push(marker);
    });
  }, []);

  /* ============================================================
     7. SYNCHRONIZE MAP WITH SHARED JOURNEY STATE
  ============================================================ */

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !mapReady || !selectedRouteId || !routes.length) {
      return;
    }

    const selected = routes.find((route) => route.route_id === selectedRouteId);

    if (!selected) return;

    const draw = () => {
      if (!mapRef.current) return;

      drawRoutesOnMap(map, routes, selectedRouteId);
      drawCheckpointMarkers(selected);
    };

    if (map.isStyleLoaded()) {
      draw();
    } else {
      map.once("load", draw);
    }
  }, [mapReady, routes, selectedRouteId, drawCheckpointMarkers]);

  /* ============================================================
     8. ROUTE SELECTION
  ============================================================ */

  const handleSelectRoute = (routeId: string) => {
    setSelectedRouteId(routeId);
    setForecastHour(0);
  };

  /* ============================================================
   9. JOURNEY GENERATION
============================================================ */

  const handlePlanRoute = async () => {
    checkpointMarkersRef.current.forEach((marker) => marker.remove());
    checkpointMarkersRef.current = [];

    await planJourney();
  };
   
  /* ============================================================
     10. DASHBOARD METRICS
  ============================================================ */
console.log("Selected route:", selectedRoute);
  const dashboardMetrics = [
    {
      label: "Route options",
      value: routes.length || "—",
      detail: routes.length ? "Available alternatives" : "Awaiting journey",
      icon: Route,
    },
    {
      label: "Weather checkpoints",
      value: selectedCheckpoints.length || "—",
      detail: `Every ${formData.checkpointInterval} miles`,
      icon: CloudRain,
    },
    {
      label: "Travel duration",
      value:
        selectedRoute && Number.isFinite(Number(selectedRoute.duration_hours))
          ? `${Number(selectedRoute.duration_hours).toFixed(2)} hrs`
          : selectedRoute &&
              Number.isFinite(Number(selectedRoute.duration_seconds))
            ? `${(Number(selectedRoute.duration_seconds) / 3600).toFixed(2)} hrs`
            : "—",
      detail: "Selected route",
      icon: Clock3,
    },
    {
      label: "Weather risk",
      value: selectedRiskSummary
        ? getAverageRiskLabel(selectedRiskSummary.average_risk)
        : "—",
      detail: weatherReady ? "Weather analysis complete" : "Awaiting analysis",
      icon: Gauge,
    },
  ];

  /* ============================================================
     11. FORECAST TIMELINE DATA
  ============================================================ */

  const timelineCheckpoint = nearestCheckpoint;

  const timelineWeather = getCheckpointWeather(timelineCheckpoint);

  const timelineRisk = timelineCheckpoint
    ? getRiskLevel(timelineCheckpoint.risk_level)
    : undefined;

  /* ============================================================
     12. USER INTERFACE
  ============================================================ */

  return (
    <div className="flex min-h-screen bg-[#f4f6fa] text-slate-800">
      {/* ======================================================
          12A. SIDEBAR
      ====================================================== */}
      <ResponsiveSidebar />

      {/* ======================================================
          12B. MAIN CONTENT
      ====================================================== */}

      <main className="min-w-0 flex-1">
        {/* HEADER */}

        <header className="flex h-[76px] items-center justify-between border-b border-slate-200 bg-white pl-16 pr-5 md:pl-16 md:pr-8 lg:px-8">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Route Planner
              </h2>

              <p className="text-xs text-slate-500">
                Weather-aware freight route intelligence
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />

            {weatherReady
              ? "Weather analysis operational"
              : "System operational"}
          </div>
        </header>

        <div className="space-y-6 p-5 md:p-8">
          {/* ==================================================
              12C. PAGE INTRODUCTION
          ================================================== */}

          <section>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-2xl font-bold tracking-tight text-slate-900">
                  Plan a safer journey
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Compare routes using forecast weather conditions and freight
                  risk.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck size={16} className="text-emerald-600" />
                Risk-aware route evaluation
              </div>
            </div>

            {/* ==================================================
                12D. JOURNEY FORM AND MAP
            ================================================== */}

            <div className="grid gap-5 xl:grid-cols-[390px_minmax(0,1fr)]">
              {/* JOURNEY FORM */}

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                    <Navigation size={18} />
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Journey details
                    </h4>

                    <p className="text-xs text-slate-500">
                      Configure your freight journey
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* ORIGIN */}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Origin
                    </label>

                    <div className="relative">
                      <MapPin
                        className="absolute left-3 top-3 text-emerald-600"
                        size={16}
                      />

                      <input
                        value={formData.origin}
                        onChange={(event) =>
                          setFormData((prev) => ({
                            ...prev,
                            origin: event.target.value,
                          }))
                        }
                        placeholder="e.g. Chicago, IL"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-sky-500 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <ArrowDownUp size={17} className="text-slate-400" />
                  </div>

                  {/* DESTINATION */}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Destination
                    </label>

                    <div className="relative">
                      <MapPin
                        className="absolute left-3 top-3 text-rose-500"
                        size={16}
                      />

                      <input
                        value={formData.destination}
                        onChange={(event) =>
                          setFormData((prev) => ({
                            ...prev,
                            destination: event.target.value,
                          }))
                        }
                        placeholder="e.g. Dallas, TX"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-sky-500 focus:bg-white"
                      />
                    </div>
                  </div>

                  {/* DEPARTURE */}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Departure date and time
                    </label>

                    <input
                      type="datetime-local"
                      value={formData.departureTime}
                      onChange={(event) =>
                        setFormData((prev) => ({
                          ...prev,
                          departureTime: event.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-sky-500"
                    />
                  </div>

                  {/* LOAD WEIGHT */}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Load weight (lbs)
                    </label>

                    <input
                      type="number"
                      min="0"
                      value={formData.loadWeight}
                      onChange={(event) =>
                        setFormData((prev) => ({
                          ...prev,
                          loadWeight: event.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-sky-500"
                    />
                  </div>

                  {/* CHECKPOINT INTERVAL */}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Weather checkpoint interval
                    </label>

                    <select
                      value={String(formData.checkpointInterval)}
                      onChange={(event) =>
                        setFormData((prev) => ({
                          ...prev,
                          checkpointInterval: Number(event.target.value),
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-sky-500"
                    >
                      <option value="10">Every 10 miles</option>

                      <option value="25">Every 25 miles</option>

                      <option value="50">Every 50 miles</option>
                    </select>
                  </div>

                  {/* GENERATE BUTTON */}

                  <button
                    onClick={handlePlanRoute}
                    disabled={isGenerating}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw size={17} className="animate-spin" />
                        Analyzing routes and weather...
                      </>
                    ) : (
                      <>
                        <Route size={17} />
                        Generate route options
                      </>
                    )}
                  </button>

                  {/* ERROR MESSAGE */}

                  {routeError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      {routeError}
                    </div>
                  )}

                  <p className="text-center text-[11px] text-slate-400">
                    Route generation and weather analysis run automatically.
                  </p>
                </div>
              </section>

              {/* MAP */}

              <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Route visualization
                    </h4>

                    <p className="text-xs text-slate-500">
                      Interactive routes and weather checkpoints
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Layers3 size={15} />
                    Mapbox
                  </div>
                </div>

                <div className="relative h-[420px] bg-[#101c2d] md:h-[560px]">
                  <div
                    ref={mapContainer}
                    className="absolute inset-0 h-full w-full"
                    style={{
                      height: "100%",
                      width: "100%",
                    }}
                  />

                  {(!mapReady || mapError) && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#101c2d] p-6 text-center">
                      <div className="max-w-sm">
                        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                          <Navigation size={24} />
                        </div>

                        <p className="text-sm font-semibold text-white">
                          {mapError
                            ? `Mapbox error: ${mapError}`
                            : "Loading interactive map..."}
                        </p>

                        {!mapError && (
                          <p className="mt-2 text-xs text-slate-400">
                            Preparing your route visualization workspace.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* MAP RISK LEGEND */}

                  <div className="absolute bottom-4 left-4 flex flex-wrap gap-3 rounded-xl border border-white/10 bg-slate-950/85 px-4 py-3 text-[11px] text-white shadow-lg backdrop-blur">
                    {(Object.entries(RISK_COLORS) as [RiskLevel, string][]).map(
                      ([level, color]) => (
                        <span key={level} className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          {level}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              </section>
            </div>

            {/* ==================================================
                12E. RECOMMENDED ROUTE
            ================================================== */}

            {recommendation && (
              <section className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <ShieldCheck size={21} />
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        Recommended route
                      </p>

                      <h3 className="mt-1 text-lg font-bold text-slate-900">
                        Route {recommendation.route_number}
                      </h3>

                      <p className="mt-1 text-sm text-slate-600">
                        Selected using weather risk first, followed by travel
                        time.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleSelectRoute(recommendation.route_id)}
                    className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    View recommended route
                  </button>
                </div>
              </section>
            )}

            {/* ==================================================
                12F. ROUTE COMPARISON CARDS
            ================================================== */}

            {routes.length > 0 && (
              <section className="mt-6">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      Available route options
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      Select a route to inspect its weather conditions and risk
                      profile.
                    </p>
                  </div>

                  <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
                    {routes.length} routes found
                  </span>
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                  {routes.map((route) => {
                    const selected = route.route_id === selectedRouteId;

                    const recommended = route.route_id === recommendedRouteId;

                    const risk = route.risk_summary;

                    return (
                      <button
                        key={route.route_id}
                        onClick={() => handleSelectRoute(route.route_id)}
                        className={`rounded-2xl border p-5 text-left transition ${
                          selected
                            ? "border-sky-500 bg-sky-50 shadow-md"
                            : "border-slate-200 bg-white hover:border-sky-300"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900">
                            Route {route.route_number}
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            {recommended && (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                                RECOMMENDED
                              </span>
                            )}

                            {selected && (
                              <span className="rounded-full bg-sky-600 px-2.5 py-1 text-[10px] font-bold text-white">
                                SELECTED
                              </span>
                            )}
                          </div>
                        </div>

                        {/* DISTANCE AND DURATION */}

                        <div className="mt-5 grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-slate-500">Distance</p>

                            <p className="mt-1 text-xl font-bold text-slate-900">
                              {Number.isFinite(Number(route.distance_miles))
                                ? `${Number(route.distance_miles).toLocaleString()} mi`
                                : "—"}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-slate-500">
                              Travel time
                            </p>

                            <p className="mt-1 text-xl font-bold text-slate-900">
                              {Number.isFinite(Number(route.duration_hours))
                                ? `${Number(route.duration_hours).toFixed(2)} hrs`
                                : Number.isFinite(
                                      Number(route.duration_seconds),
                                    )
                                  ? `${(Number(route.duration_seconds) / 3600).toFixed(2)} hrs`
                                  : "—"}
                            </p>
                          </div>
                        </div>

                        {/* RISK SUMMARY */}

                        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-200 pt-4">
                          <div>
                            <p className="text-[10px] text-slate-500">Severe</p>

                            <p className="mt-1 text-sm font-bold text-rose-600">
                              {(risk?.severe_miles ?? 0).toFixed(1)} mi
                            </p>
                          </div>

                          <div>
                            <p className="text-[10px] text-slate-500">High</p>

                            <p className="mt-1 text-sm font-bold text-orange-600">
                              {(risk?.high_miles ?? 0).toFixed(1)} mi
                            </p>
                          </div>

                          <div>
                            <p className="text-[10px] text-slate-500">
                              No Travel
                            </p>

                            <p className="mt-1 text-sm font-bold text-red-700">
                              {(risk?.no_travel_miles ?? 0).toFixed(1)} mi
                            </p>
                          </div>
                        </div>

                        {/* FORECAST COVERAGE */}

                        <div className="mt-4">
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="text-slate-500">
                              Forecast coverage
                            </span>

                            <span className="font-semibold text-slate-800">
                              {(risk?.forecast_coverage_percent ?? 0).toFixed(
                                1,
                              )}
                              %
                            </span>
                          </div>

                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{
                                width: `${Math.min(
                                  100,
                                  risk?.forecast_coverage_percent ?? 0,
                                )}%`,
                              }}
                            />
                          </div>
                        </div>

                        {/* CHECKPOINT AND ARRIVAL DETAILS */}

                        <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">Checkpoints</span>

                            <span className="font-semibold text-slate-800">
                              {route.checkpoints.length}
                            </span>
                          </div>

                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">
                              Estimated arrival
                            </span>

                            <span className="font-semibold text-slate-800">
                              {formatDate(route.estimated_arrival)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </section>

          {/* ==================================================
              12G. DASHBOARD METRICS
          ================================================== */}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {dashboardMetrics.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">
                    {item.label}
                  </p>

                  <item.icon size={18} className="text-slate-400" />
                </div>

                <p className="mt-3 text-2xl font-bold text-slate-900">
                  {item.value}
                </p>

                <p className="mt-1 text-xs text-slate-400">{item.detail}</p>
              </div>
            ))}
          </section>

          {/* ==================================================
              12H. SELECTED ROUTE RISK BREAKDOWN
          ================================================== */}

          {selectedRoute && weatherReady && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Route {selectedRoute.route_number} risk assessment
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Weather-related risk exposure across this route.
                  </p>
                </div>

                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {selectedRiskSummary?.forecast_coverage_percent?.toFixed(1) ??
                    0}
                  % forecast coverage
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: "Severe-risk miles",
                    value: selectedRiskSummary?.severe_miles ?? 0,
                    color: "text-rose-600",
                  },
                  {
                    label: "High-risk miles",
                    value: selectedRiskSummary?.high_miles ?? 0,
                    color: "text-orange-600",
                  },
                  {
                    label: "No-travel miles",
                    value: selectedRiskSummary?.no_travel_miles ?? 0,
                    color: "text-red-800",
                  },
                  {
                    label: "Average risk score",
                    value: selectedRiskSummary?.average_risk ?? 0,
                    color: "text-slate-900",
                  },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl bg-slate-50 p-4"
                  >
                    <p className="text-xs text-slate-500">{metric.label}</p>

                    <p className={`mt-2 text-2xl font-bold ${metric.color}`}>
                      {Number(metric.value).toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ==================================================
              12I. CHECKPOINT WEATHER DETAILS
          ================================================== */}

          {selectedRoute && weatherReady && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h3 className="text-sm font-bold text-slate-900">
                  Weather checkpoint analysis
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Forecast conditions and risk classification at each
                  checkpoint.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Checkpoint</th>

                      <th className="px-5 py-3 font-semibold">Distance</th>

                      <th className="px-5 py-3 font-semibold">Arrival</th>

                      <th className="px-5 py-3 font-semibold">Wind</th>

                      <th className="px-5 py-3 font-semibold">Rain</th>

                      <th className="px-5 py-3 font-semibold">Snow</th>

                      <th className="px-5 py-3 font-semibold">Risk level</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {selectedCheckpoints.map((checkpoint, index) => {
                      const level = getRiskLevel(checkpoint.risk_level);

                      return (
                        <tr
                          key={`${selectedRoute.route_id}-${index}`}
                          className="hover:bg-slate-50"
                        >
                          <td className="px-5 py-3 font-semibold text-slate-800">
                            #{checkpoint.number ?? index + 1}
                          </td>

                          <td className="px-5 py-3 text-slate-600">
                            {checkpoint.distance_miles.toFixed(1)} mi
                          </td>

                          <td className="px-5 py-3 text-slate-600">
                            {formatDate(checkpoint.arrival_at)}
                          </td>

                          <td className="px-5 py-3 text-slate-600">
                            {(checkpoint.weather?.wind_mph ?? 0).toFixed(1)} mph
                          </td>

                          <td className="px-5 py-3 text-slate-600">
                            {(
                              checkpoint.weather?.rain_inches_per_hour ?? 0
                            ).toFixed(3)}{" "}
                            in/hr
                          </td>

                          <td className="px-5 py-3 text-slate-600">
                            {(
                              checkpoint.weather?.snow_inches_per_hour ?? 0
                            ).toFixed(3)}{" "}
                            in/hr
                          </td>

                          <td className="px-5 py-3">
                            <span
                              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${RISK_BADGE_CLASSES[level]}`}
                            >
                              {level}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ==================================================
              12J. WEATHER FORECAST TIMELINE
          ================================================== */}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Weather forecast timeline
                </h4>

                <p className="mt-1 text-xs text-slate-500">
                  Inspect the nearest analyzed checkpoint as journey time
                  progresses.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Wind size={15} />
                <CloudRain size={15} />
                <Snowflake size={15} />
              </div>
            </div>

            {!weatherReady || !selectedCheckpoints.length ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-5 py-10 text-center">
                <Cloud size={26} className="mx-auto text-slate-300" />

                <p className="mt-3 text-sm font-semibold text-slate-600">
                  Forecast timeline
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Generate a journey to inspect weather conditions along your
                  route.
                </p>
              </div>
            ) : (
              <div className="mt-6">
                {/* TIMELINE SLIDER */}

                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Departure</span>
                  <span>48 hours</span>
                </div>

                <input
                  type="range"
                  min="0"
                  max="48"
                  step="1"
                  value={forecastHour}
                  onChange={(event) =>
                    setForecastHour(Number(event.target.value))
                  }
                  className="mt-3 w-full cursor-pointer accent-sky-600"
                />

                <div className="mt-2 flex justify-between text-[10px] text-slate-400">
                  <span>0h</span>
                  <span>12h</span>
                  <span>24h</span>
                  <span>36h</span>
                  <span>48h</span>
                </div>

                {/* SELECTED TIME */}

                <div className="mt-6 grid gap-4 md:grid-cols-[1fr_1fr]">
                  <div className="rounded-xl bg-slate-50 p-5">
                    <p className="text-xs font-medium text-slate-500">
                      Selected journey time
                    </p>

                    <p className="mt-2 text-2xl font-bold text-slate-900">
                      +{forecastHour} hours
                    </p>

                    <p className="mt-2 text-xs text-slate-500">
                      Nearest checkpoint:{" "}
                      {timelineCheckpoint
                        ? `#${timelineCheckpoint.number ?? selectedCheckpoints.indexOf(timelineCheckpoint) + 1}`
                        : "Unavailable"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {timelineCheckpoint
                        ? formatDate(timelineCheckpoint.arrival_at)
                        : ""}
                    </p>
                  </div>

                  {/* WEATHER CONDITIONS */}

                  <div className="rounded-xl border border-slate-200 p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-600">
                        Checkpoint weather conditions
                      </p>

                      {timelineRisk && (
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${RISK_BADGE_CLASSES[timelineRisk]}`}
                        >
                          {timelineRisk}
                        </span>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-3 gap-3">
                      <div>
                        <Wind size={18} className="text-sky-600" />

                        <p className="mt-2 text-lg font-bold text-slate-900">
                          {(timelineWeather.wind_mph ?? 0).toFixed(1)}
                        </p>

                        <p className="text-[10px] text-slate-500">Wind mph</p>
                      </div>

                      <div>
                        <CloudRain size={18} className="text-sky-600" />

                        <p className="mt-2 text-lg font-bold text-slate-900">
                          {(timelineWeather.rain_inches_per_hour ?? 0).toFixed(
                            3,
                          )}
                        </p>

                        <p className="text-[10px] text-slate-500">Rain in/hr</p>
                      </div>

                      <div>
                        <Snowflake size={18} className="text-sky-600" />

                        <p className="mt-2 text-lg font-bold text-slate-900">
                          {(timelineWeather.snow_inches_per_hour ?? 0).toFixed(
                            3,
                          )}
                        </p>

                        <p className="text-[10px] text-slate-500">Snow in/hr</p>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-[11px] text-slate-400">
                  This timeline selects the nearest available route checkpoint.
                  It does not interpolate new weather readings between analyzed
                  checkpoints.
                </p>
              </div>
            )}
          </section>

          {/* ==================================================
              12K. ROUTING LIMITATION / DISCLAIMER
          ================================================== */}

          <section className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0 text-amber-600"
            />

            <div>
              <p className="text-xs font-semibold text-amber-900">
                Routing and freight safety information
              </p>

              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Routes are generated using Mapbox standard driving directions.
                Load weight is used in weather-risk classification; this
                implementation does not provide truck-specific road
                restrictions, bridge clearance, or vehicle-dimension validation.
                Weather forecasts are estimates and should be verified before
                dispatch.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
};


/* ============================================================
   13. EXPORT
============================================================ */


function WeatherIntelligencePage() {
  const {
    routes,
    selectedRouteId,
    recommendedRouteId,
    setSelectedRouteId,
    weatherReady,
    forecastHour,
    setForecastHour,
    formData,
  } = useJourney();

  const selectedRoute = routes.find(
    (route) => route.route_id === selectedRouteId,
  );

  const checkpoints = selectedRoute?.checkpoints ?? [];

  const availableCheckpoints = checkpoints.filter(
    (checkpoint) =>
      checkpoint.forecast_available !== false &&
      checkpoint.weather != null &&
      checkpoint.risk_level !== "Unavailable",
  );

  const nearestCheckpoint = useMemo(() => {
    if (!checkpoints.length) return undefined;

    return checkpoints.reduce((closest, checkpoint) => {
      const currentDifference = Math.abs(
        checkpoint.elapsed_seconds / 3600 - forecastHour,
      );

      const closestDifference = Math.abs(
        closest.elapsed_seconds / 3600 - forecastHour,
      );

      return currentDifference < closestDifference ? checkpoint : closest;
    });
  }, [checkpoints, forecastHour]);

  const riskCounts = useMemo(() => {
    const counts: Record<string, number> = {
      Low: 0,
      Moderate: 0,
      High: 0,
      Severe: 0,
      "No Travel": 0,
      Unavailable: 0,
    };

    checkpoints.forEach((checkpoint) => {
      const level =
        checkpoint.forecast_available === false ||
        !checkpoint.weather ||
        checkpoint.risk_level === "Unavailable"
          ? "Unavailable"
          : checkpoint.risk_level || "Unavailable";

      counts[level] = (counts[level] ?? 0) + 1;
    });

    return counts;
  }, [checkpoints]);

  const weatherExtremes = useMemo(() => {
    const values = availableCheckpoints.map(
      (checkpoint) => checkpoint.weather!,
    );

    return {
      maxWind: Math.max(0, ...values.map((weather) => weather.wind_mph ?? 0)),
      maxRain: Math.max(
        0,
        ...values.map((weather) => weather.rain_inches_per_hour ?? 0),
      ),
      maxSnow: Math.max(
        0,
        ...values.map((weather) => weather.snow_inches_per_hour ?? 0),
      ),
    };
  }, [availableCheckpoints]);

  const coverage = selectedRoute?.risk_summary?.forecast_coverage_percent ?? 0;

  const selectedWeather = nearestCheckpoint?.weather;

  const selectedForecastAvailable =
    nearestCheckpoint != null &&
    nearestCheckpoint.forecast_available !== false &&
    selectedWeather != null &&
    nearestCheckpoint.risk_level !== "Unavailable";

  const selectedRisk =
    nearestCheckpoint?.risk_level &&
    nearestCheckpoint.risk_level !== "Unavailable"
      ? nearestCheckpoint.risk_level
      : null;

  const riskColor = (level?: string) => {
    if (!level || level === "Unavailable") return "#94a3b8";
    return getRiskColor(level);
  };

  const riskClass = (level?: string) => {
    if (!level || level === "Unavailable") {
      return "bg-slate-100 text-slate-600";
    }

    return RISK_BADGE_CLASSES[getRiskLevel(level)];
  };

  const formatHours = (seconds?: number) => {
    if (seconds == null || !Number.isFinite(seconds)) return "—";
    return `${(seconds / 3600).toFixed(1)} hrs`;
  };

  return (
    <div className="flex min-h-screen bg-[#f4f6fa] text-slate-800">
      {/* SIDEBAR */}
      <ResponsiveSidebar />

      {/* MAIN CONTENT */}

      <main className="min-w-0 flex-1">
        <header className="flex h-[76px] items-center justify-between border-b border-slate-200 bg-white pl-16 pr-5 md:pl-16 md:pr-8 lg:px-8">
          <div>
            <h2 className="text-lg font-bold">Weather Intelligence</h2>
            <p className="text-xs text-slate-500">
              Weather conditions and freight risk monitoring
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {weatherReady ? "Analysis available" : "Awaiting journey"}
          </div>
        </header>

        <div className="space-y-6 p-5 md:p-8">
          {/* INTRODUCTION */}

          <section>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Weather intelligence center
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Monitor forecast conditions, identify hazardous checkpoints and
              understand weather exposure across your journey.
            </p>
          </section>

          {/* EMPTY STATE */}

          {!weatherReady || !routes.length ? (
            <section className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <CloudRain size={30} />
              </div>

              <h3 className="mt-5 text-lg font-bold text-slate-900">
                No weather analysis available yet
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
                Generate a journey first. Spotter will retrieve weather
                forecasts for route checkpoints and calculate their associated
                freight risks.
              </p>

              <NavLink
                to="/routes"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-sky-700"
              >
                <Route size={17} />
                Open Route Planner
              </NavLink>
            </section>
          ) : (
            <>
              {/* ROUTE SELECTOR */}

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Analyzed journey
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Select a route to inspect its weather conditions.
                    </p>
                  </div>

                  <span className="text-xs text-slate-500">
                    {formData.origin} → {formData.destination}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {routes.map((route) => (
                    <button
                      key={route.route_id}
                      onClick={() => setSelectedRouteId(route.route_id)}
                      className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                        selectedRouteId === route.route_id
                          ? "border-sky-500 bg-sky-50 text-sky-700"
                          : "border-slate-200 text-slate-600 hover:border-sky-300"
                      }`}
                    >
                      Route {route.route_number}
                      {route.route_id === recommendedRouteId
                        ? " · Recommended"
                        : ""}
                    </button>
                  ))}
                </div>
              </section>

              {selectedRoute && (
                <>
                  {/* WEATHER SUMMARY */}

                  <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      {
                        label: "Maximum wind",
                        value: `${weatherExtremes.maxWind.toFixed(1)} mph`,
                        icon: Wind,
                        description: "Across analyzed checkpoints",
                      },
                      {
                        label: "Maximum rainfall",
                        value: `${weatherExtremes.maxRain.toFixed(3)} in/hr`,
                        icon: CloudRain,
                        description: "Hourly precipitation",
                      },
                      {
                        label: "Maximum snowfall",
                        value: `${weatherExtremes.maxSnow.toFixed(3)} in/hr`,
                        icon: Snowflake,
                        description: "Hourly snowfall",
                      },
                      {
                        label: "Forecast coverage",
                        value: `${coverage.toFixed(1)}%`,
                        icon: ShieldCheck,
                        description: `${availableCheckpoints.length} of ${checkpoints.length} checkpoints`,
                      },
                    ].map((metric) => (
                      <div
                        key={metric.label}
                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-medium text-slate-500">
                            {metric.label}
                          </p>
                          <metric.icon size={19} className="text-slate-400" />
                        </div>

                        <p className="mt-3 text-2xl font-bold text-slate-900">
                          {metric.value}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-400">
                          {metric.description}
                        </p>
                      </div>
                    ))}
                  </section>

                  {/* RISK DISTRIBUTION */}

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-5">
                      <h3 className="text-sm font-bold text-slate-900">
                        Weather risk distribution
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Number of checkpoints in each risk category.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {Object.entries(riskCounts).map(([level, count]) => (
                        <div key={level} className="rounded-xl bg-slate-50 p-4">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-600">
                              {level}
                            </span>

                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{
                                backgroundColor: riskColor(level),
                              }}
                            />
                          </div>

                          <p className="mt-2 text-2xl font-bold text-slate-900">
                            {count}
                          </p>

                          <p className="text-[10px] text-slate-400">
                            {count === 1 ? "checkpoint" : "checkpoints"}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* ROUTE WEATHER HEATMAP */}

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Route weather risk heatmap
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Each segment represents an analyzed route checkpoint.
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-3 text-[10px] text-slate-500">
                        {(
                          [
                            "Low",
                            "Moderate",
                            "High",
                            "Severe",
                            "No Travel",
                          ] as RiskLevel[]
                        ).map((level) => (
                          <span
                            key={level}
                            className="flex items-center gap-1.5"
                          >
                            <span
                              className="h-2 w-2 rounded-sm"
                              style={{ backgroundColor: RISK_COLORS[level] }}
                            />
                            {level}
                          </span>
                        ))}
                      </div>
                    </div>

                    {checkpoints.length ? (
                      <>
                        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10 md:grid-cols-12">
                          {checkpoints.map((checkpoint, index) => {
                            const available =
                              checkpoint.forecast_available !== false &&
                              checkpoint.weather != null &&
                              checkpoint.risk_level !== "Unavailable";

                            const level = available
                              ? checkpoint.risk_level
                              : "Unavailable";

                            return (
                              <div
                                key={`${selectedRoute.route_id}-heat-${index}`}
                                title={`Checkpoint ${checkpoint.number ?? index + 1}: ${level}`}
                                className="group relative flex h-12 items-center justify-center rounded-md text-[10px] font-bold text-white"
                                style={{
                                  backgroundColor: riskColor(level),
                                }}
                              >
                                {checkpoint.number ?? index + 1}
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-4 flex justify-between text-[10px] text-slate-400">
                          <span>Origin · 0 mi</span>
                          <span>
                            Destination ·{" "}
                            {selectedRoute.distance_miles.toFixed(1)} mi
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-slate-500">
                        No checkpoints are available for this route.
                      </p>
                    )}
                  </section>

                  {/* FORECAST TIMELINE */}

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          48-hour weather forecast
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Inspect the nearest analyzed checkpoint at each
                          journey time.
                        </p>
                      </div>

                      <span className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700">
                        +{forecastHour} hours
                      </span>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max="48"
                      step="1"
                      value={forecastHour}
                      onChange={(event) =>
                        setForecastHour(Number(event.target.value))
                      }
                      className="mt-6 w-full cursor-pointer accent-sky-600"
                    />

                    <div className="mt-2 flex justify-between text-[10px] text-slate-400">
                      <span>Departure</span>
                      <span>12h</span>
                      <span>24h</span>
                      <span>36h</span>
                      <span>48h</span>
                    </div>

                    <div className="mt-6 grid gap-4 lg:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 p-5">
                        <p className="text-xs text-slate-500">
                          Nearest checkpoint
                        </p>

                        <p className="mt-2 text-2xl font-bold text-slate-900">
                          {nearestCheckpoint
                            ? `#${nearestCheckpoint.number ?? checkpoints.indexOf(nearestCheckpoint) + 1}`
                            : "Unavailable"}
                        </p>

                        <p className="mt-2 text-xs text-slate-500">
                          {nearestCheckpoint
                            ? `${nearestCheckpoint.distance_miles.toFixed(1)} miles from origin`
                            : "No checkpoint available"}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {formatDate(nearestCheckpoint?.arrival_at)}
                        </p>

                        <p className="mt-3 text-xs text-slate-500">
                          Estimated journey time:{" "}
                          {formatHours(nearestCheckpoint?.elapsed_seconds)}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 p-5">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-slate-600">
                            Weather at checkpoint
                          </p>

                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${riskClass(selectedForecastAvailable ? (selectedRisk ?? undefined) : "Unavailable")}`}
                          >
                            {selectedForecastAvailable
                              ? selectedRisk
                              : "Unavailable"}
                          </span>
                        </div>

                        {selectedForecastAvailable ? (
                          <div className="mt-5 grid grid-cols-3 gap-3">
                            <div>
                              <Wind size={19} className="text-sky-600" />
                              <p className="mt-2 text-lg font-bold text-slate-900">
                                {(selectedWeather?.wind_mph ?? 0).toFixed(1)}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Wind mph
                              </p>
                            </div>

                            <div>
                              <CloudRain size={19} className="text-sky-600" />
                              <p className="mt-2 text-lg font-bold text-slate-900">
                                {(
                                  selectedWeather?.rain_inches_per_hour ?? 0
                                ).toFixed(3)}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Rain in/hr
                              </p>
                            </div>

                            <div>
                              <Snowflake size={19} className="text-sky-600" />
                              <p className="mt-2 text-lg font-bold text-slate-900">
                                {(
                                  selectedWeather?.snow_inches_per_hour ?? 0
                                ).toFixed(3)}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Snow in/hr
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="py-8 text-center">
                            <AlertTriangle
                              size={22}
                              className="mx-auto text-amber-500"
                            />
                            <p className="mt-2 text-xs font-semibold text-slate-700">
                              Forecast unavailable
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              No reliable weather reading is available for this
                              checkpoint.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="mt-4 text-[11px] text-slate-400">
                      The slider selects the nearest analyzed checkpoint. It
                      does not create new forecast readings between checkpoints.
                    </p>
                  </section>

                  {/* CHECKPOINT TABLE */}

                  <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 px-5 py-4">
                      <h3 className="text-sm font-bold text-slate-900">
                        Detailed checkpoint weather analysis
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Conditions, estimated arrival times and risk
                        classifications.
                      </p>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[850px] text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500">
                          <tr>
                            <th className="px-5 py-3">Checkpoint</th>
                            <th className="px-5 py-3">Distance</th>
                            <th className="px-5 py-3">Arrival</th>
                            <th className="px-5 py-3">Wind</th>
                            <th className="px-5 py-3">Rain</th>
                            <th className="px-5 py-3">Snow</th>
                            <th className="px-5 py-3">Risk</th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                          {checkpoints.map((checkpoint, index) => {
                            const available =
                              checkpoint.forecast_available !== false &&
                              checkpoint.weather != null &&
                              checkpoint.risk_level !== "Unavailable";

                            return (
                              <tr
                                key={`${selectedRoute.route_id}-${index}`}
                                className="hover:bg-slate-50"
                              >
                                <td className="px-5 py-3 font-semibold text-slate-800">
                                  #{checkpoint.number ?? index + 1}
                                </td>

                                <td className="px-5 py-3 text-slate-600">
                                  {checkpoint.distance_miles.toFixed(1)} mi
                                </td>

                                <td className="px-5 py-3 text-slate-600">
                                  {formatDate(checkpoint.arrival_at)}
                                </td>

                                <td className="px-5 py-3 text-slate-600">
                                  {available
                                    ? `${(checkpoint.weather?.wind_mph ?? 0).toFixed(1)} mph`
                                    : "—"}
                                </td>

                                <td className="px-5 py-3 text-slate-600">
                                  {available
                                    ? `${(checkpoint.weather?.rain_inches_per_hour ?? 0).toFixed(3)} in/hr`
                                    : "—"}
                                </td>

                                <td className="px-5 py-3 text-slate-600">
                                  {available
                                    ? `${(checkpoint.weather?.snow_inches_per_hour ?? 0).toFixed(3)} in/hr`
                                    : "—"}
                                </td>

                                <td className="px-5 py-3">
                                  <span
                                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${riskClass(available ? checkpoint.risk_level : "Unavailable")}`}
                                  >
                                    {available
                                      ? checkpoint.risk_level
                                      : "Unavailable"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </>
          )}

          {/* DISCLAIMER */}

          <section className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0 text-amber-600"
            />

            <div>
              <p className="text-xs font-semibold text-amber-900">
                Weather forecast limitations
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Weather conditions are forecast estimates retrieved from
                Open-Meteo. Risk classifications are based on the assessment
                thresholds and load-weight rules. Always verify conditions
                before dispatch.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}



function RouteAnalyticsPage() {
  const {
    routes,
    recommendedRouteId,
    selectedRouteId,
    setSelectedRouteId,
    weatherReady,
    formData,
  } = useJourney();

  const riskLevels: RiskLevel[] = [
    "Low",
    "Moderate",
    "High",
    "Severe",
    "No Travel",
  ];

  const routeAnalytics = useMemo(() => {
    return routes.map((route) => {
      const checkpoints = route.checkpoints || [];

      const checkpointCounts: Record<RiskLevel, number> = {
        Low: 0,
        Moderate: 0,
        High: 0,
        Severe: 0,
        "No Travel": 0,
      };

      const exposureMiles: Record<RiskLevel, number> = {
        Low: 0,
        Moderate: 0,
        High: 0,
        Severe: 0,
        "No Travel": 0,
      };

      let hasSegmentMiles = false;

      checkpoints.forEach((checkpoint) => {
        const level = checkpoint.risk_level;

        if (
          !level ||
          level === "Unavailable" ||
          !riskLevels.includes(level as RiskLevel)
        ) {
          return;
        }

        const risk = level as RiskLevel;

        checkpointCounts[risk] += 1;

        if (
          typeof checkpoint.segment_miles === "number" &&
          checkpoint.segment_miles >= 0
        ) {
          hasSegmentMiles = true;
          exposureMiles[risk] += checkpoint.segment_miles;
        }
      });

      const summary = route.risk_summary;

      // Prefer the backend's summarized exposure values where supplied.
      exposureMiles.Severe = summary?.severe_miles ?? exposureMiles.Severe;

      exposureMiles.High = summary?.high_miles ?? exposureMiles.High;

      exposureMiles["No Travel"] =
        summary?.no_travel_miles ?? exposureMiles["No Travel"];

      const totalRiskCheckpoints = Object.values(checkpointCounts).reduce(
        (total, count) => total + count,
        0,
      );

      const totalExposure = Object.values(exposureMiles).reduce(
        (total, miles) => total + miles,
        0,
      );

      const analyzedMiles =
        summary?.analyzed_miles ?? (hasSegmentMiles ? totalExposure : 0);

      const averageRisk = summary?.average_risk;

      return {
        ...route,
        checkpointCounts,
        exposureMiles,
        totalRiskCheckpoints,
        totalExposure,
        analyzedMiles,
        averageRisk,
        averageRiskLabel: getAverageRiskLabel(averageRisk),
        forecastCoverage: summary?.forecast_coverage_percent,
        hasSegmentMiles,
      };
    });
  }, [routes]);

  const recommendedRoute = routeAnalytics.find(
    (route) => route.route_id === recommendedRouteId,
  );

  const selectedRoute =
    routeAnalytics.find((route) => route.route_id === selectedRouteId) ??
    recommendedRoute ??
    routeAnalytics[0];

  const totalDistance = routeAnalytics.reduce(
    (total, route) => total + (route.distance_miles || 0),
    0,
  );

  const averageDuration =
    routeAnalytics.length > 0
      ? routeAnalytics.reduce(
          (total, route) => total + (route.duration_seconds || 0),
          0,
        ) / routeAnalytics.length
      : 0;

  const averageCoverage = routeAnalytics.filter(
    (route) => typeof route.forecastCoverage === "number",
  );

  const coverageValue =
    averageCoverage.length > 0
      ? averageCoverage.reduce(
          (total, route) => total + (route.forecastCoverage ?? 0),
          0,
        ) / averageCoverage.length
      : null;

  const formatDuration = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return "Unavailable";

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.round((seconds % 3600) / 60);

    if (hours === 0) return `${minutes} min`;

    return `${hours}h ${minutes}m`;
  };

  const formatMiles = (value?: number) => {
    if (value === undefined || !Number.isFinite(value)) {
      return "Unavailable";
    }

    return `${value.toFixed(1)} mi`;
  };

  const formatPercentage = (value?: number | null) => {
    if (value === undefined || value === null || !Number.isFinite(value)) {
      return "Unavailable";
    }

    return `${value.toFixed(0)}%`;
  };

  const getRiskBarWidth = (value: number, maximum: number) => {
    if (maximum <= 0) return "0%";
    return `${Math.max(0, (value / maximum) * 100)}%`;
  };

  const riskColorClasses: Record<RiskLevel, string> = {
    Low: "bg-emerald-500",
    Moderate: "bg-amber-400",
    High: "bg-orange-500",
    Severe: "bg-rose-500",
    "No Travel": "bg-red-800",
  };

  const hasAnalysis = routeAnalytics.length > 0 && weatherReady;

  return (
    <div className="flex min-h-screen bg-[#f4f6fa] text-slate-900">
      {/* SIDEBAR */}
      <ResponsiveSidebar />

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1">
        <header className="flex min-h-[76px] items-center justify-between border-b border-slate-200 bg-white pl-16 pr-5 md:pl-16 md:pr-8 lg:px-8">
          <div>
            <h2 className="text-lg font-bold tracking-tight">
              Route Analytics
            </h2>
            <p className="text-xs text-slate-500">
              Comparative performance and freight risk exposure
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {hasAnalysis ? "Analysis available" : "Awaiting route analysis"}
          </div>
        </header>

        <div className="space-y-6 p-5 md:p-8">
          {!hasAnalysis ? (
            <section className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <Activity size={30} />
              </div>

              <h3 className="mt-5 text-xl font-bold text-slate-900">
                No route analytics available
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Generate a journey from the Route Planner to compare route
                efficiency, weather exposure and freight safety performance.
              </p>

              <NavLink
                to="/routes"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-sky-700"
              >
                <Route size={16} />
                Open Route Planner
              </NavLink>
            </section>
          ) : (
            <>
              {/* JOURNEY CONTEXT */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Analyzed journey
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <h3 className="text-lg font-bold text-slate-900">
                        {formData.origin}
                      </h3>

                      <ArrowDownUp
                        size={17}
                        className="rotate-90 text-sky-500"
                      />

                      <h3 className="text-lg font-bold text-slate-900">
                        {formData.destination}
                      </h3>
                    </div>
                  </div>

                  <NavLink
                    to="/routes"
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-sky-300 hover:text-sky-700"
                  >
                    View route planner
                  </NavLink>
                </div>

                <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-400">Departure</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {formatDate(formData.departureTime)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">Load weight</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {Number(formData.loadWeight).toLocaleString()} lb
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">
                      Checkpoint interval
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {formData.checkpointInterval} miles
                    </p>
                  </div>
                </div>
              </section>

              {/* KPI CARDS */}
              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">
                      Routes analyzed
                    </p>
                    <Route size={19} className="text-sky-600" />
                  </div>

                  <p className="mt-3 text-3xl font-bold tabular-nums">
                    {routeAnalytics.length}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Alternative journeys generated
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">
                      Average travel time
                    </p>
                    <Clock3 size={19} className="text-violet-600" />
                  </div>

                  <p className="mt-3 text-3xl font-bold tabular-nums">
                    {formatDuration(averageDuration)}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Across generated routes
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">
                      Combined route distance
                    </p>
                    <Navigation size={19} className="text-emerald-600" />
                  </div>

                  <p className="mt-3 text-3xl font-bold tabular-nums">
                    {totalDistance.toLocaleString(undefined, {
                      maximumFractionDigits: 1,
                    })}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Miles across all alternatives
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">
                      Average forecast coverage
                    </p>
                    <Cloud size={19} className="text-amber-500" />
                  </div>

                  <p className="mt-3 text-3xl font-bold tabular-nums">
                    {formatPercentage(coverageValue)}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Across available route forecasts
                  </p>
                </div>
              </section>

              {/* ROUTE COMPARISON */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-5 md:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">
                        Route performance comparison
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Compare distance, duration, risk and forecast coverage.
                      </p>
                    </div>

                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-500">
                      {routeAnalytics.length} alternatives
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-4 font-semibold">Route</th>
                        <th className="px-5 py-4 font-semibold">Distance</th>
                        <th className="px-5 py-4 font-semibold">Duration</th>
                        <th className="px-5 py-4 font-semibold">
                          Average risk
                        </th>
                        <th className="px-5 py-4 font-semibold">No Travel</th>
                        <th className="px-5 py-4 font-semibold">Coverage</th>
                        <th className="px-5 py-4 font-semibold">Action</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {routeAnalytics.map((route) => {
                        const isRecommended =
                          route.route_id === recommendedRouteId;

                        const isSelected = route.route_id === selectedRouteId;

                        const averageRiskLevel = getRiskLevel(
                          route.averageRiskLabel,
                        );

                        return (
                          <tr
                            key={route.route_id}
                            className={
                              isSelected ? "bg-sky-50/60" : "hover:bg-slate-50"
                            }
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
                                  {route.route_number}
                                </span>

                                <div>
                                  <p className="font-semibold text-slate-800">
                                    Route {route.route_number}
                                  </p>

                                  {isRecommended && (
                                    <span className="text-[10px] font-semibold text-emerald-600">
                                      Recommended
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4 font-medium text-slate-700">
                              {formatMiles(route.distance_miles)}
                            </td>

                            <td className="px-5 py-4 text-slate-600">
                              {formatDuration(route.duration_seconds)}
                            </td>

                            <td className="px-5 py-4">
                              <span
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                  RISK_BADGE_CLASSES[averageRiskLevel]
                                }`}
                              >
                                {route.averageRiskLabel}
                              </span>
                            </td>

                            <td className="px-5 py-4 font-semibold text-slate-700">
                              {formatMiles(route.exposureMiles["No Travel"])}
                            </td>

                            <td className="px-5 py-4 text-slate-600">
                              {formatPercentage(route.forecastCoverage)}
                            </td>

                            <td className="px-5 py-4">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedRouteId(route.route_id)
                                }
                                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                                  isSelected
                                    ? "bg-sky-600 text-white"
                                    : "border border-slate-200 text-slate-600 hover:border-sky-300 hover:text-sky-700"
                                }`}
                              >
                                {isSelected ? "Selected" : "Inspect route"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-400">
                  The recommended route follows the backend risk-priority
                  comparison. Select a route to inspect its risk exposure below.
                </div>
              </section>

              {/* RISK EXPOSURE */}
              <section className="grid gap-6 xl:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      Risk exposure distribution
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {selectedRoute
                        ? `Route ${selectedRoute.route_number} risk breakdown`
                        : "Select a route to inspect its risk breakdown"}
                    </p>
                  </div>

                  {selectedRoute && (
                    <>
                      <div className="mt-6 space-y-5">
                        {riskLevels.map((level) => {
                          const value = selectedRoute.exposureMiles[level];

                          const maximum = Math.max(
                            ...riskLevels.map(
                              (risk) => selectedRoute.exposureMiles[risk],
                            ),
                            1,
                          );

                          return (
                            <div key={level}>
                              <div className="mb-2 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`h-2.5 w-2.5 rounded-full ${riskColorClasses[level]}`}
                                  />
                                  <span className="text-xs font-medium text-slate-600">
                                    {level}
                                  </span>
                                </div>

                                <span className="text-xs font-semibold tabular-nums text-slate-800">
                                  {selectedRoute.hasSegmentMiles ||
                                  level === "Severe" ||
                                  level === "High" ||
                                  level === "No Travel"
                                    ? formatMiles(value)
                                    : `${selectedRoute.checkpointCounts[level]} checkpoints`}
                                </span>
                              </div>

                              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full transition-all ${riskColorClasses[level]}`}
                                  style={{
                                    width: getRiskBarWidth(value, maximum),
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5">
                        <div>
                          <p className="text-xs text-slate-400">
                            Analyzed distance
                          </p>
                          <p className="mt-1 text-lg font-bold text-slate-900">
                            {formatMiles(selectedRoute.analyzedMiles)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-400">
                            Risk checkpoints
                          </p>
                          <p className="mt-1 text-lg font-bold text-slate-900">
                            {selectedRoute.totalRiskCheckpoints}
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* SELECTED ROUTE SUMMARY */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      Selected route overview
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Key journey and safety indicators
                    </p>
                  </div>

                  {selectedRoute && (
                    <>
                      <div className="mt-5 rounded-xl bg-slate-50 p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs text-slate-500">
                              Route {selectedRoute.route_number}
                            </p>
                            <p className="mt-1 text-xl font-bold text-slate-900">
                              {formatMiles(selectedRoute.distance_miles)}
                            </p>
                          </div>

                          {selectedRoute.route_id === recommendedRouteId && (
                            <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-[10px] font-bold text-emerald-700">
                              RECOMMENDED
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 divide-y divide-slate-100">
                        <div className="flex items-center justify-between py-3">
                          <span className="text-xs text-slate-500">
                            Estimated arrival
                          </span>
                          <span className="text-xs font-semibold text-slate-800">
                            {formatDate(selectedRoute.estimated_arrival)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between py-3">
                          <span className="text-xs text-slate-500">
                            Travel duration
                          </span>
                          <span className="text-xs font-semibold text-slate-800">
                            {formatDuration(selectedRoute.duration_seconds)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between py-3">
                          <span className="text-xs text-slate-500">
                            Average risk score
                          </span>
                          <span className="text-xs font-semibold text-slate-800">
                            {selectedRoute.averageRisk !== undefined &&
                            selectedRoute.averageRisk !== null
                              ? selectedRoute.averageRisk.toFixed(2)
                              : "Unavailable"}
                          </span>
                        </div>

                        <div className="flex items-center justify-between py-3">
                          <span className="text-xs text-slate-500">
                            Forecast coverage
                          </span>
                          <span className="text-xs font-semibold text-slate-800">
                            {formatPercentage(selectedRoute.forecastCoverage)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between py-3">
                          <span className="text-xs text-slate-500">
                            No Travel exposure
                          </span>
                          <span className="text-xs font-semibold text-red-700">
                            {formatMiles(
                              selectedRoute.exposureMiles["No Travel"],
                            )}
                          </span>
                        </div>
                      </div>

                      <NavLink
                        to="/weather"
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700"
                      >
                        <Cloud size={15} />
                        View weather intelligence
                      </NavLink>
                    </>
                  )}
                </div>
              </section>

              {/* CHECKPOINT COMPARISON */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-5 md:p-6">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      Checkpoint risk comparison
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Weather and risk classifications for the selected route.
                    </p>
                  </div>
                </div>

                {selectedRoute && selectedRoute.checkpoints.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-sm">
                      <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-5 py-4 font-semibold">
                            Checkpoint
                          </th>
                          <th className="px-5 py-4 font-semibold">Distance</th>
                          <th className="px-5 py-4 font-semibold">Arrival</th>
                          <th className="px-5 py-4 font-semibold">Wind</th>
                          <th className="px-5 py-4 font-semibold">Rain</th>
                          <th className="px-5 py-4 font-semibold">Snow</th>
                          <th className="px-5 py-4 font-semibold">Risk</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {selectedRoute.checkpoints.map((checkpoint, index) => {
                          const risk =
                            checkpoint.risk_level &&
                            checkpoint.risk_level !== "Unavailable"
                              ? getRiskLevel(checkpoint.risk_level)
                              : null;

                          return (
                            <tr
                              key={`${selectedRoute.route_id}-${checkpoint.checkpoint_number ?? index}`}
                              className="hover:bg-slate-50"
                            >
                              <td className="px-5 py-4 font-semibold text-slate-800">
                                #{checkpoint.checkpoint_number ?? index + 1}
                              </td>

                              <td className="px-5 py-4 text-slate-600">
                                {formatMiles(checkpoint.distance_miles)}
                              </td>

                              <td className="px-5 py-4 text-xs text-slate-600">
                                {formatDate(checkpoint.arrival_at)}
                              </td>

                              <td className="px-5 py-4 text-slate-600">
                                {checkpoint.weather?.wind_mph != null
                                  ? `${checkpoint.weather.wind_mph.toFixed(1)} mph`
                                  : "—"}
                              </td>

                              <td className="px-5 py-4 text-slate-600">
                                {checkpoint.weather?.rain_inches_per_hour !=
                                null
                                  ? `${checkpoint.weather.rain_inches_per_hour.toFixed(3)} in/hr`
                                  : "—"}
                              </td>

                              <td className="px-5 py-4 text-slate-600">
                                {checkpoint.weather?.snow_inches_per_hour !=
                                null
                                  ? `${checkpoint.weather.snow_inches_per_hour.toFixed(3)} in/hr`
                                  : "—"}
                              </td>

                              <td className="px-5 py-4">
                                {risk ? (
                                  <span
                                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${RISK_BADGE_CLASSES[risk]}`}
                                  >
                                    {risk}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400">
                                    Unavailable
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="p-8 text-center text-sm text-slate-400">
                    No checkpoint data is available for this route.
                  </p>
                )}

                <div className="border-t border-slate-100 px-5 py-3">
                  <p className="text-[11px] text-slate-400">
                    Checkpoint readings represent the available forecast data
                    returned by the weather analysis service.
                  </p>
                </div>
              </section>

              {/* RECOMMENDATION */}
              {recommendedRoute && (
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 md:p-6">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <ShieldCheck size={21} />
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        System recommendation
                      </p>

                      <h3 className="mt-1 text-lg font-bold text-emerald-950">
                        Route {recommendedRoute.route_number} is the preferred
                        option
                      </h3>

                      <p className="mt-2 max-w-3xl text-sm leading-6 text-emerald-800">
                        The recommendation prioritizes No Travel exposure,
                        followed by Severe and High exposure, average risk, and
                        then travel duration. Always review the route conditions
                        before dispatch.
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedRouteId(recommendedRoute.route_id)
                        }
                        className="mt-4 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                      >
                        Inspect recommended route
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* DISCLAIMER */}
              <section className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <AlertTriangle
                  size={18}
                  className="mt-0.5 shrink-0 text-amber-600"
                />

                <div>
                  <p className="text-xs font-semibold text-amber-900">
                    Analytics and safety limitations
                  </p>

                  <p className="mt-1 text-xs leading-relaxed text-amber-800">
                    Route analytics are based on generated driving routes and
                    available forecast checkpoints. Forecast gaps may affect
                    exposure calculations. This system does not validate
                    truck-specific restrictions, bridge clearances or vehicle
                    dimensions. Verify conditions and applicable restrictions
                    before dispatch.
                  </p>
                </div>
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}


function App() {
  return (
    <BrowserRouter>
      <JourneyProvider>
        <Routes>
          <RouterRoute path="/" element={<Navigate to="/routes" replace />} />
          <RouterRoute path="/routes" element={<PlannerDashboard />} />
          <RouterRoute path="/weather" element={<WeatherIntelligencePage />} />
          <RouterRoute path="/analytics" element={<RouteAnalyticsPage />} />
          <RouterRoute path="*" element={<Navigate to="/routes" replace />} />
        </Routes>
      </JourneyProvider>
    </BrowserRouter>
  );
}

export default App;