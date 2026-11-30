import { describe, expect, it } from "vitest";
import { demoAnalysis, REQUEST } from "@/test/fixtures";
import { createMockRouteService } from "./mockRouteService";
import { classify, combineRisk } from "./riskModel";

describe("demo adapter", () => {
  it("is deterministic", () => {
    expect(demoAnalysis("mixed")).toEqual(demoAnalysis("mixed"));
  });

  it("covers every risk level across the mixed scenario", () => {
    const { routes } = demoAnalysis("mixed");
    for (const level of ["low", "moderate", "high", "severe", "no_travel", "unknown"] as const) {
      expect(routes.some((r) => r.risk_summary.miles_by_level[level] > 0)).toBe(true);
    }
  });

  it.each([10, 25, 50] as const)("is internally consistent at %i mile sampling", (interval) => {
    for (const route of demoAnalysis("mixed", { ...REQUEST, sampling_interval_mi: interval })
      .routes) {
      const sum = Object.values(route.risk_summary.miles_by_level).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(route.distance_mi, 0);
      expect(route.segments).toHaveLength(route.checkpoints.length - 1);
      expect(route.checkpoints[1]!.distance_from_origin_mi).toBe(interval);
      expect(route.checkpoints.at(-1)!.distance_from_origin_mi).toBe(route.distance_mi);
      const offsets = route.checkpoints[0]!.forecast_timeline.map((f) => f.offset_hours);
      expect([offsets[0], offsets.at(-1)]).toEqual([0, 48]);
    }
  });

  it("produces each recommendation outcome", () => {
    expect(demoAnalysis("clear").recommendation.outcome).toBe("meets_criteria");
    expect(demoAnalysis("mixed").recommendation.outcome).toBe("best_available");
    expect(demoAnalysis("incomplete").recommendation.outcome).toBe("incomplete_coverage");
    expect(demoAnalysis("winter_storm").recommendation.outcome).toBe("all_routes_no_travel");
    expect(demoAnalysis("winter_storm").recommended_route_id).toBeNull();
    expect(demoAnalysis("no_routes").recommendation.outcome).toBe("no_routes");
  });

  it("supports the reverse trip and refuses unsupported pairs", async () => {
    const reverse = { ...REQUEST, origin: REQUEST.destination, destination: REQUEST.origin };
    const start = demoAnalysis("clear", reverse).routes[0]!.checkpoints[0]!.coordinates;
    expect(start[0]).toBeCloseTo(REQUEST.destination.coordinates[0], 1);
    const boise = { ...REQUEST.destination, id: "loc-boise-id" };
    await expect(
      createMockRouteService(0).analyzeRoute({ ...REQUEST, destination: boise }),
    ).rejects.toMatchObject({ code: "demo_route_unavailable" });
  });

  it("serves route and checkpoint details for a completed analysis", async () => {
    const service = createMockRouteService(0);
    const analysis = await service.analyzeRoute(REQUEST);
    const route = analysis.routes[0]!;
    expect(await service.getRouteDetails(analysis.id, route.id)).toBe(route);
    expect(
      await service.getCheckpointDetails(analysis.id, route.id, route.checkpoints[2]!.id),
    ).toBe(route.checkpoints[2]);
  });

  it("does not let missing readings look safe", () => {
    expect(combineRisk(["low", "unknown"])).toBe("unknown");
    expect(combineRisk(["severe", "unknown"])).toBe("severe");
    const risk = classify({ wind_speed_mph: 5, rain_in_per_hr: 0, snow_in_per_hr: null }, 40_000);
    expect(risk.overall).toBe("unknown");
  });

  it.each([
    [24.9, 0, 0, 80_000, "low"],
    [25, 0, 0, 80_000, "moderate"],
    [35, 0, 0, 40_000, "high"],
    [35, 0, 0, 40_001, "severe"],
    [45, 0, 0, 30_000, "severe"],
    [45, 0, 0, 30_001, "no_travel"],
    [55, 0, 0, 1, "no_travel"],
    [0, 0.099, 0, 1, "low"],
    [0, 0.1, 0, 1, "moderate"],
    [0, 0.25, 0, 1, "high"],
    [0, 0.5, 0, 1, "severe"],
    [0, 1, 0, 1, "severe"],
    [0, 1.001, 0, 1, "no_travel"],
    [0, 0, 0.5, 1, "moderate"],
    [0, 0, 1, 1, "high"],
    [0, 0, 2, 1, "severe"],
    [0, 0, 3, 1, "severe"],
    [0, 0, 3.001, 1, "no_travel"],
  ])("uses the backend limits: wind %d, rain %d, snow %d, %d lb is %s", (w, r, s, lb, level) => {
    const weather = { wind_speed_mph: w, rain_in_per_hr: r, snow_in_per_hr: s };
    expect(classify(weather, lb).overall).toBe(level);
  });
});
