import type { CorridorMode } from "@/features/route-planner/state/plannerReducer";
import type {
  Checkpoint,
  CheckpointForecast,
  RiskLevel,
  RouteAlternative,
  RouteSegment,
} from "@/services/api/types";

/** Pick the supplied forecast for the current view. Never interpolates or invents values. */
export function checkpointForecast(
  checkpoint: Checkpoint,
  mode: CorridorMode,
  offsetHours: number,
): CheckpointForecast | null {
  if (mode === "eta") return checkpoint.at_eta;
  return checkpoint.forecast_timeline.find((f) => f.offset_hours === offsetHours) ?? null;
}

export function segmentRisk(
  segment: RouteSegment,
  mode: CorridorMode,
  offsetHours: number,
): RiskLevel {
  if (mode === "eta") return segment.risk_at_eta;
  return segment.forecast_timeline.find((f) => f.offset_hours === offsetHours)?.risk ?? "unknown";
}

export function viewLabel(mode: CorridorMode, offsetHours: number): string {
  return mode === "eta" ? "At truck arrival" : `Departure +${offsetHours} h`;
}

export function offsetToIso(departureIso: string, offsetHours: number): string {
  return new Date(new Date(departureIso).getTime() + offsetHours * 3_600_000).toISOString();
}

/** Last checkpoint the truck is scheduled to have reached at the given moment. */
export function truckProgress(route: RouteAlternative, atIso: string): Checkpoint | null {
  const at = new Date(atIso).getTime();
  return route.checkpoints.findLast((c) => new Date(c.eta).getTime() <= at) ?? null;
}
