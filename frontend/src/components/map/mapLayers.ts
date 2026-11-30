import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { RISK_CSS_VAR, RISK_DISPLAY_ORDER } from "@/utils/risk";
import { checkpointFeatures, routeFeatures, segmentFeatures, type MapView } from "./mapData";

export const HIT_LAYER = "route-hit";
export const CHECKPOINT_LAYER = "checkpoints";

const EMPTY = { type: "FeatureCollection" as const, features: [] };
const DASHES = [
  [3, 1],
  [1.6, 1.2],
  [0.6, 1.1],
];

function cssColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#000000";
}

/** One risk palette for the whole app: the map reads the CSS variables used everywhere else. */
function riskColor(): ExpressionSpecification {
  return [
    "match",
    ["get", "risk"],
    ...RISK_DISPLAY_ORDER.flatMap((r) => [r, cssColor(RISK_CSS_VAR[r])]),
    cssColor(RISK_CSS_VAR.unknown),
  ] as unknown as ExpressionSpecification;
}

export function addRouteLayers(map: MapLibreMap) {
  const color = riskColor();
  const ink = cssColor("--color-map-casing");
  const halo = cssColor("--color-map-halo");
  const round = { "line-cap": "round", "line-join": "round" } as const;
  const isSelected: ExpressionSpecification = ["get", "selected"];
  const notSelected: ExpressionSpecification = ["!", ["get", "selected"]];

  map.addSource("routes", { type: "geojson", data: EMPTY });
  map.addSource("segments", { type: "geojson", data: EMPTY });
  map.addSource("checkpoints", { type: "geojson", data: EMPTY });

  map.addLayer({
    id: "alt-casing",
    type: "line",
    source: "routes",
    filter: notSelected,
    layout: round,
    paint: { "line-color": halo, "line-width": 7, "line-opacity": 0.85 },
  });
  DASHES.forEach((dash, i) => {
    map.addLayer({
      id: `alt-line-${i}`,
      type: "line",
      source: "segments",
      filter: ["all", notSelected, ["==", ["get", "treatment"], i]],
      paint: {
        "line-color": color,
        "line-width": 4,
        "line-opacity": 0.95,
        "line-dasharray": dash,
      },
    });
  });
  map.addLayer({
    id: "selected-casing",
    type: "line",
    source: "routes",
    filter: isSelected,
    layout: round,
    paint: { "line-color": ink, "line-width": 10 },
  });
  map.addLayer({
    id: "selected-line",
    type: "line",
    source: "segments",
    filter: isSelected,
    layout: { "line-join": "round" },
    paint: { "line-color": color, "line-width": 6.5 },
  });
  map.addLayer({
    id: HIT_LAYER,
    type: "line",
    source: "routes",
    paint: { "line-color": ink, "line-width": 20, "line-opacity": 0 },
  });
  map.addLayer({
    id: CHECKPOINT_LAYER,
    type: "circle",
    source: "checkpoints",
    paint: {
      "circle-color": color,
      "circle-radius": ["case", ["get", "selected"], 9, 6],
      "circle-stroke-color": ["case", ["get", "selected"], ink, halo],
      "circle-stroke-width": ["case", ["get", "selected"], 4, 2],
    },
  });
}

export function updateRouteData(map: MapLibreMap, view: MapView) {
  map.getSource<GeoJSONSource>("routes")?.setData(routeFeatures(view));
  map.getSource<GeoJSONSource>("segments")?.setData(segmentFeatures(view));
  map.getSource<GeoJSONSource>("checkpoints")?.setData(checkpointFeatures(view));
}
