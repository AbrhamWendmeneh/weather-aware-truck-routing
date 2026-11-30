import { describe, expect, it } from "vitest";
import { demoAnalysis } from "@/test/fixtures";
import { checkpointFeatures, routeFeatures, segmentFeatures, type MapView } from "./mapData";

const analysis = demoAnalysis("mixed");
const view: MapView = {
  analysis,
  selectedRouteId: "route-i70",
  selectedCheckpointId: null,
  mode: "eta",
  offsetHours: 0,
  showAlternatives: true,
};

describe("map data", () => {
  it("draws all three supplied geometries", () => {
    const { features } = routeFeatures(view);
    expect(features.map((f) => f.geometry)).toEqual(analysis.routes.map((r) => r.geometry));
    expect(features.filter((f) => f.properties.selected)).toHaveLength(1);
  });

  it("hides alternatives on request", () => {
    expect(routeFeatures({ ...view, showAlternatives: false }).features).toHaveLength(1);
  });

  it("gives each route its own line treatment and segments that join up", () => {
    const { features } = segmentFeatures(view);
    expect(new Set(features.map((f) => f.properties.treatment)).size).toBe(3);
    const own = features.filter((f) => f.properties.routeId === "route-i70");
    for (let i = 1; i < own.length; i++) {
      expect(own[i]!.geometry.coordinates[0]).toEqual(own[i - 1]!.geometry.coordinates.at(-1));
    }
  });

  it("only draws checkpoints of the selected route, with the supplied risk", () => {
    const { features } = checkpointFeatures({ ...view, mode: "forecast", offsetHours: 24 });
    expect(features.map((f) => f.properties.risk)).toEqual(
      analysis.routes[1]!.checkpoints.map(
        (c) => c.forecast_timeline.find((f) => f.offset_hours === 24)!.risk.overall,
      ),
    );
  });

  it("shows unknown when the backend supplies no forecast for an offset", () => {
    const risks = segmentFeatures({ ...view, mode: "forecast", offsetHours: 1 }).features;
    expect(new Set(risks.map((f) => f.properties.risk))).toEqual(new Set(["unknown"]));
  });

  it("is empty before an analysis", () => {
    expect(routeFeatures({ ...view, analysis: null }).features).toEqual([]);
  });
});
