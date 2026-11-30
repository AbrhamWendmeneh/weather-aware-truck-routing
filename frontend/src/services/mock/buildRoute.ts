import type {
  Checkpoint,
  CheckpointForecast,
  ForecastCoverage,
  Position,
  RiskLevel,
  RouteAlternative,
  RoutePlanRequest,
  RouteSegment,
} from "@/services/api/types";
import { RISK_LEVELS } from "@/services/api/types";
import type { CorridorFixture } from "./fixtures/corridors";
import type { DemoScenario } from "./fixtures/scenarios";
import { MeasuredLine } from "./measuredLine";
import { averageScore, classify, combineRisk } from "./riskModel";
import { HORIZON_H, STEP_H, isComplete, round, weatherAt } from "./weatherField";

function addHours(iso: string, h: number): string {
  return new Date(new Date(iso).getTime() + h * 3_600_000).toISOString();
}

export function coverageOf(checkpoints: Checkpoint[]): ForecastCoverage {
  const total = checkpoints.length;
  const withData = checkpoints.filter((c) => isComplete(c.at_eta.weather)).length;
  return {
    checkpoints_total: total,
    checkpoints_with_data: withData,
    // Floor so that a partial result never displays as 100%.
    percent: total === 0 ? 0 : Math.floor((withData / total) * 100),
    is_complete: total > 0 && withData === total,
  };
}

/** Mile marks for checkpoints. Skips a mark that would fall almost on top of the destination. */
function checkpointMiles(totalMi: number, intervalMi: number): number[] {
  const marks: number[] = [];
  for (let m = 0; m < totalMi - intervalMi * 0.1; m += intervalMi) marks.push(m);
  return [...marks, totalMi];
}

export function buildRoute(
  corridor: CorridorFixture,
  req: RoutePlanRequest,
  reverse: boolean,
  scenario: DemoScenario,
): RouteAlternative {
  const points: Position[] = reverse ? [...corridor.coordinates].reverse() : corridor.coordinates;
  const total = corridor.distance_mi;
  const line = new MeasuredLine(points, total);
  const milesPerHour = total / (corridor.duration_min / 60);
  const marks = checkpointMiles(total, req.sampling_interval_mi);

  const checkpoints: Checkpoint[] = marks.map((mile, i) => {
    const coordinates = line.at(mile);
    const forecastAt = (h: number): CheckpointForecast => {
      const weather = weatherAt(coordinates, h, scenario);
      return {
        offset_hours: round(h, 2),
        valid_at: addHours(req.departure_at, h),
        weather,
        risk: classify(weather, req.load_weight_lb),
      };
    };
    const etaH = mile / milesPerHour;
    const timeline: CheckpointForecast[] = [];
    for (let h = 0; h <= HORIZON_H; h += STEP_H) timeline.push(forecastAt(h));
    return {
      id: `${corridor.id}-cp${String(i + 1).padStart(2, "0")}`,
      sequence: i + 1,
      coordinates,
      distance_from_origin_mi: round(mile, 1),
      eta: addHours(req.departure_at, etaH),
      at_eta: forecastAt(etaH),
      forecast_timeline: timeline,
    };
  });

  // Demo rule: a segment takes the worse of the risks at its two ends.
  const segments: RouteSegment[] = checkpoints.slice(1).map((end, i) => {
    const start = checkpoints[i]!;
    return {
      id: `${corridor.id}-seg${String(i + 1).padStart(2, "0")}`,
      start_checkpoint_id: start.id,
      end_checkpoint_id: end.id,
      length_mi: round(end.distance_from_origin_mi - start.distance_from_origin_mi, 1),
      geometry: { type: "LineString", coordinates: line.slice(marks[i]!, marks[i + 1]!) },
      risk_at_eta: combineRisk([start.at_eta.risk.overall, end.at_eta.risk.overall]),
      forecast_timeline: start.forecast_timeline.map((f, j) => ({
        offset_hours: f.offset_hours,
        risk: combineRisk([f.risk.overall, end.forecast_timeline[j]!.risk.overall]),
      })),
    };
  });

  const miles = Object.fromEntries(RISK_LEVELS.map((l) => [l, 0])) as Record<RiskLevel, number>;
  for (const s of segments) miles[s.risk_at_eta] = round(miles[s.risk_at_eta] + s.length_mi, 1);

  const average = averageScore(miles);

  return {
    id: corridor.id,
    label: corridor.label,
    name: corridor.name,
    via: corridor.via,
    geometry: { type: "LineString", coordinates: points },
    distance_mi: total,
    duration_min: corridor.duration_min,
    eta: addHours(req.departure_at, corridor.duration_min / 60),
    risk_summary: {
      miles_by_level: miles,
      average_score: average === null ? null : round(average, 2),
    },
    forecast_coverage: coverageOf(checkpoints),
    recommendation_status: "alternative",
    checkpoints,
    segments,
  };
}
