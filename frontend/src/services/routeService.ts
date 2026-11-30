import type {
  Checkpoint,
  LocationRef,
  RouteAlternative,
  RouteAnalysis,
  RoutePlanRequest,
} from "./api/types";

/** Only present on the development adapter. The UI renders demo controls when it exists. */
export interface DemoControls {
  regionLabel: string;
  sampleTrip: { origin: LocationRef; destination: LocationRef };
  scenarios: readonly { id: string; label: string; description: string }[];
  getScenarioId(): string;
  setScenario(id: string): void;
  subscribe(listener: () => void): () => void;
}

/** The single boundary the UI depends on. Mock and HTTP adapters both implement it. */
export interface RouteService {
  readonly mode: "mock" | "http";
  readonly demo?: DemoControls;
  searchLocations(query: string, signal?: AbortSignal): Promise<LocationRef[]>;
  analyzeRoute(request: RoutePlanRequest, signal?: AbortSignal): Promise<RouteAnalysis>;
  getRouteDetails(
    analysisId: string,
    routeId: string,
    signal?: AbortSignal,
  ): Promise<RouteAlternative>;
  getCheckpointDetails(
    analysisId: string,
    routeId: string,
    checkpointId: string,
    signal?: AbortSignal,
  ): Promise<Checkpoint>;
}
