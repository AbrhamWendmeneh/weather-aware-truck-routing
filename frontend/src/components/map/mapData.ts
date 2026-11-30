import type { Feature, FeatureCollection, LineString, Point } from "geojson";
import type { CorridorMode } from "@/features/route-planner/state/plannerReducer";
import { checkpointForecast, segmentRisk } from "@/features/weather-analysis/forecast";
import type { Checkpoint, RiskLevel, RouteAnalysis } from "@/services/api/types";

export interface MapView {
  analysis: RouteAnalysis | null;
  selectedRouteId: string | null;
  selectedCheckpointId: string | null;
  mode: CorridorMode;
  offsetHours: number;
  showAlternatives: boolean;
}

export interface RouteProps {
  routeId: string;
  selected: boolean;
}
export interface SegmentProps extends RouteProps {
  risk: RiskLevel;
  /** Index into the dash patterns, so alternatives differ by more than color. */
  treatment: number;
}
export interface CheckpointProps {
  id: string;
  sequence: number;
  miles: number;
  risk: RiskLevel;
  selected: boolean;
}

function visibleRoutes(view: MapView) {
  return (view.analysis?.routes ?? []).filter(
    (r) => view.showAlternatives || r.id === view.selectedRouteId,
  );
}

export function routeFeatures(view: MapView): FeatureCollection<LineString, RouteProps> {
  return {
    type: "FeatureCollection",
    features: visibleRoutes(view).map((r) => ({
      type: "Feature",
      geometry: r.geometry,
      properties: { routeId: r.id, selected: r.id === view.selectedRouteId },
    })),
  };
}

export function segmentFeatures(view: MapView): FeatureCollection<LineString, SegmentProps> {
  const order = view.analysis?.routes.map((r) => r.id) ?? [];
  return {
    type: "FeatureCollection",
    features: visibleRoutes(view).flatMap((r) =>
      r.segments.map((s) => ({
        type: "Feature" as const,
        geometry: s.geometry,
        properties: {
          routeId: r.id,
          selected: r.id === view.selectedRouteId,
          treatment: order.indexOf(r.id) % 3,
          risk: segmentRisk(s, view.mode, view.offsetHours),
        },
      })),
    ),
  };
}

export function checkpointFeatures(view: MapView): FeatureCollection<Point, CheckpointProps> {
  const route = view.analysis?.routes.find((r) => r.id === view.selectedRouteId);
  const toFeature = (c: Checkpoint): Feature<Point, CheckpointProps> => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: c.coordinates },
    properties: {
      id: c.id,
      sequence: c.sequence,
      miles: c.distance_from_origin_mi,
      risk: checkpointForecast(c, view.mode, view.offsetHours)?.risk.overall ?? "unknown",
      selected: c.id === view.selectedCheckpointId,
    },
  });
  return { type: "FeatureCollection", features: (route?.checkpoints ?? []).map(toFeature) };
}
