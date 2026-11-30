/**
 * Wire contract shared with the Django REST Framework backend.
 * Field names are snake_case to match DRF serializer defaults, so no mapping layer is needed.
 */

export type RiskLevel = "low" | "moderate" | "high" | "severe" | "no_travel" | "unknown";

export const RISK_LEVELS: readonly RiskLevel[] = [
  "low",
  "moderate",
  "high",
  "severe",
  "no_travel",
  "unknown",
] as const;

export type SamplingIntervalMiles = 10 | 25 | 50;

/** GeoJSON position: [longitude, latitude]. */
export type Position = [number, number];

export interface LineStringGeometry {
  type: "LineString";
  coordinates: Position[];
}

export interface LocationRef {
  id: string;
  label: string;
  /** GeoJSON order: [longitude, latitude]. */
  coordinates: Position;
}

export interface RoutePlanRequest {
  origin: LocationRef;
  destination: LocationRef;
  /** ISO 8601 with UTC offset, e.g. 2026-11-29T06:00:00-07:00 */
  departure_at: string;
  load_weight_lb: number;
  sampling_interval_mi: SamplingIntervalMiles;
}

/** null means the measurement is unavailable — never treat it as zero. */
export interface WeatherMeasurements {
  wind_speed_mph: number | null;
  rain_in_per_hr: number | null;
  snow_in_per_hr: number | null;
}

export interface LoadWindOverride {
  applied: boolean;
  reason: string | null;
}

export interface RiskAssessment {
  wind: RiskLevel;
  rain: RiskLevel;
  snow: RiskLevel;
  load_wind_override: LoadWindOverride;
  overall: RiskLevel;
  /** 1 (low) – 5 (no travel); null when unknown. */
  score: number | null;
}

export interface CheckpointForecast {
  /** Hours after the planned departure time. */
  offset_hours: number;
  /** Timestamp the forecast values are valid for. */
  valid_at: string;
  weather: WeatherMeasurements;
  risk: RiskAssessment;
}

export interface Checkpoint {
  id: string;
  sequence: number;
  coordinates: Position;
  distance_from_origin_mi: number;
  eta: string;
  /** Forecast valid at the truck's estimated arrival at this checkpoint. */
  at_eta: CheckpointForecast;
  /** Forecasts at fixed offsets from departure (0–48 h). */
  forecast_timeline: CheckpointForecast[];
}

export interface RiskSummary {
  /** Sum of segment lengths per risk level at estimated arrival. */
  miles_by_level: Record<RiskLevel, number>;
  /** Distance-weighted score of the miles with known risk, 1-5; null when none are known. */
  average_score: number | null;
}

export interface ForecastCoverage {
  checkpoints_total: number;
  /** Checkpoints where wind, rain and snow are all available at arrival. */
  checkpoints_with_data: number;
  /** 0–100 */
  percent: number;
  is_complete: boolean;
}

export type RouteRecommendationStatus = "recommended" | "alternative" | "not_advised";

export interface SegmentForecast {
  offset_hours: number;
  risk: RiskLevel;
}

/** Stretch of road between two consecutive checkpoints. Its risk is decided by the backend. */
export interface RouteSegment {
  id: string;
  start_checkpoint_id: string;
  end_checkpoint_id: string;
  length_mi: number;
  geometry: LineStringGeometry;
  risk_at_eta: RiskLevel;
  forecast_timeline: SegmentForecast[];
}

export interface RouteAlternative {
  id: string;
  /** Short label for maps and tabs, e.g. "A". */
  label: string;
  name: string;
  via: string;
  geometry: LineStringGeometry;
  distance_mi: number;
  duration_min: number;
  eta: string;
  risk_summary: RiskSummary;
  forecast_coverage: ForecastCoverage;
  recommendation_status: RouteRecommendationStatus;
  checkpoints: Checkpoint[];
  segments: RouteSegment[];
}

export type RecommendationOutcome =
  | "meets_criteria"
  | "best_available"
  | "incomplete_coverage"
  | "all_routes_no_travel"
  | "no_routes";

export interface Recommendation {
  outcome: RecommendationOutcome;
  headline: string;
  reasons: string[];
}

/** What the routing provider can and cannot do. */
export interface RoutingInfo {
  provider: string;
  /** Vehicle profile used for routing, e.g. "car". */
  profile: string;
  /** True only if truck restrictions were sent to and applied by the provider. */
  truck_specific: boolean;
  limitations: string[];
}

export interface AnalysisMetadata {
  data_source: "demo" | "live";
  weather_provider: string;
  /** null when the provider does not report it. */
  forecast_issued_at: string | null;
  /** Last time the provider has a forecast for. Later arrivals are unknown. */
  forecast_available_until: string;
  forecast_horizon_hours: number;
  forecast_step_hours: number;
  generated_at: string;
  routing: RoutingInfo;
}

export interface RouteAnalysis {
  id: string;
  request: RoutePlanRequest;
  routes: RouteAlternative[];
  recommended_route_id: string | null;
  recommendation: Recommendation;
  forecast_coverage: ForecastCoverage;
  metadata: AnalysisMetadata;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}
