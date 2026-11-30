import type { RouteService } from "../routeService";
import { ApiError, type ApiClient } from "./client";
import type { Checkpoint, LocationRef, RouteAlternative, RouteAnalysis } from "./types";

const BASE = "/api/v1";

/** Catches a mismatched backend early with a clear message instead of a render crash. */
function assertAnalysis(value: unknown): asserts value is RouteAnalysis {
  const a = value as Partial<RouteAnalysis> | null;
  const valid =
    typeof a === "object" &&
    a !== null &&
    Array.isArray(a.routes) &&
    a.routes.every(
      (r) => Array.isArray(r.checkpoints) && Array.isArray(r.segments) && !!r.risk_summary,
    ) &&
    !!a.request &&
    !!a.recommendation &&
    !!a.forecast_coverage &&
    !!a.metadata;
  if (!valid) {
    throw new ApiError(
      "The routing service returned a response this version of the app does not understand.",
      200,
      "contract_mismatch",
    );
  }
}

/** HTTP adapter for the Django REST API. */
export function createHttpRouteService(client: ApiClient): RouteService {
  const routePath = (analysisId: string, routeId: string) =>
    `${BASE}/route-analyses/${encodeURIComponent(analysisId)}/routes/${encodeURIComponent(routeId)}/`;

  return {
    mode: "http",
    searchLocations: (q, signal) =>
      client.request<LocationRef[]>(`${BASE}/locations/`, { query: { q }, signal }),
    async analyzeRoute(body, signal) {
      const analysis = await client.request<unknown>(`${BASE}/route-analyses/`, {
        method: "POST",
        body,
        signal,
      });
      assertAnalysis(analysis);
      return analysis;
    },
    getRouteDetails: (analysisId, routeId, signal) =>
      client.request<RouteAlternative>(routePath(analysisId, routeId), { signal }),
    getCheckpointDetails: (analysisId, routeId, checkpointId, signal) =>
      client.request<Checkpoint>(
        `${routePath(analysisId, routeId)}checkpoints/${encodeURIComponent(checkpointId)}/`,
        { signal },
      ),
  };
}
