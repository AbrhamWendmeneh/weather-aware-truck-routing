import type { RoutePlanRequest } from "@/services/api/types";
import { DEMO_DESTINATION, DEMO_ORIGIN } from "@/services/mock/fixtures/locations";
import { DEMO_SCENARIOS, type DemoScenario } from "@/services/mock/fixtures/scenarios";
import { buildDemoAnalysis } from "@/services/mock/mockRouteService";

export const REQUEST: RoutePlanRequest = {
  origin: DEMO_ORIGIN,
  destination: DEMO_DESTINATION,
  departure_at: "2030-01-15T06:00:00-07:00",
  load_weight_lb: 42_000,
  sampling_interval_mi: 25,
};

export function demoAnalysis(id: DemoScenario["id"], request: RoutePlanRequest = REQUEST) {
  const scenario = DEMO_SCENARIOS.find((s) => s.id === id);
  if (!scenario) throw new Error(`Unknown scenario ${id}`);
  return buildDemoAnalysis(request, scenario);
}
