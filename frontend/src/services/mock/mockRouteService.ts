/**
 * Development adapter. Produces deterministic responses that follow the exact Django contract.
 * To remove it: delete this folder and the `useMockApi` branch in src/services/index.ts.
 */
import { ApiError } from "@/services/api/client";
import type { RouteAnalysis, RoutePlanRequest } from "@/services/api/types";
import type { RouteService } from "@/services/routeService";
import { buildRoute, coverageOf } from "./buildRoute";
import { DEMO_CORRIDORS } from "./fixtures/corridors";
import { DEMO_DESTINATION, DEMO_LOCATIONS, DEMO_ORIGIN } from "./fixtures/locations";
import { DEMO_SCENARIOS, type DemoScenario } from "./fixtures/scenarios";
import { rankRoutes } from "./rankRoutes";
import { HORIZON_H, STEP_H } from "./weatherField";

function hashString(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}

export function buildDemoAnalysis(req: RoutePlanRequest, scenario: DemoScenario): RouteAnalysis {
  const forward = req.origin.id === DEMO_ORIGIN.id && req.destination.id === DEMO_DESTINATION.id;
  const backward = req.origin.id === DEMO_DESTINATION.id && req.destination.id === DEMO_ORIGIN.id;
  if (!forward && !backward) {
    throw new ApiError(
      "Demo data only covers Denver, CO and Salt Lake City, UT, in either direction. Choose those two cities to continue.",
      422,
      "demo_route_unavailable",
    );
  }
  const corridors = scenario.id === "no_routes" ? [] : DEMO_CORRIDORS;
  const ranked = rankRoutes(corridors.map((c) => buildRoute(c, req, backward, scenario)));

  // Fixed relative to departure so the same request always yields the same response.
  const sixHours = 6 * 3_600_000;
  const departure = new Date(req.departure_at).getTime();
  const issued = new Date((Math.floor(departure / sixHours) - 1) * sixHours).toISOString();

  return {
    id: `demo-${scenario.id}-${hashString(JSON.stringify(req))}`,
    request: req,
    routes: ranked.routes,
    recommended_route_id: ranked.recommendedId,
    recommendation: ranked.recommendation,
    forecast_coverage: coverageOf(ranked.routes.flatMap((r) => r.checkpoints)),
    metadata: {
      data_source: "demo",
      weather_provider: `Demo scenario: ${scenario.label}`,
      forecast_issued_at: issued,
      forecast_available_until: new Date(departure + HORIZON_H * 3_600_000).toISOString(),
      forecast_horizon_hours: HORIZON_H,
      forecast_step_hours: STEP_H,
      generated_at: issued,
      routing: {
        provider: "Demo data",
        profile: "car",
        truck_specific: false,
        limitations: ["Truck height, weight, hazmat and restricted roads are not considered."],
      },
    },
  };
}

export function createMockRouteService(latencyMs = 700): RouteService {
  const cache = new Map<string, RouteAnalysis>();
  const listeners = new Set<() => void>();
  let scenario: DemoScenario = DEMO_SCENARIOS[0]!;

  const findRoute = (analysisId: string, routeId: string) => {
    const route = cache.get(analysisId)?.routes.find((r) => r.id === routeId);
    if (!route) throw new ApiError("Route not found.", 404, "not_found");
    return route;
  };

  return {
    mode: "mock",
    demo: {
      regionLabel: "Denver, CO to Salt Lake City, UT",
      sampleTrip: { origin: DEMO_ORIGIN, destination: DEMO_DESTINATION },
      scenarios: DEMO_SCENARIOS,
      getScenarioId: () => scenario.id,
      setScenario(id) {
        scenario = DEMO_SCENARIOS.find((s) => s.id === id) ?? scenario;
        listeners.forEach((l) => l());
      },
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
    async searchLocations(query, signal) {
      await delay(Math.min(latencyMs, 120), signal);
      const q = query.trim().toLowerCase();
      return DEMO_LOCATIONS.filter((l) => l.label.toLowerCase().includes(q));
    },
    async analyzeRoute(req, signal) {
      const current = scenario;
      await delay(latencyMs, signal);
      if (current.id === "service_error") {
        throw new ApiError(
          "The routing service is temporarily unavailable (simulated by the demo scenario).",
          503,
          "service_unavailable",
        );
      }
      const analysis = buildDemoAnalysis(req, current);
      cache.set(analysis.id, analysis);
      return analysis;
    },
    async getRouteDetails(analysisId, routeId) {
      return findRoute(analysisId, routeId);
    },
    async getCheckpointDetails(analysisId, routeId, checkpointId) {
      const cp = findRoute(analysisId, routeId).checkpoints.find((c) => c.id === checkpointId);
      if (!cp) throw new ApiError("Checkpoint not found.", 404, "not_found");
      return cp;
    },
  };
}
