import { screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { createApiClient } from "@/services/api/client";
import { createHttpRouteService } from "@/services/api/routes";
import { createMockRouteService } from "@/services/mock/mockRouteService";
import sample from "@/test/backendAnalysis.json";
import { demoAnalysis } from "@/test/fixtures";
import { fillSampleTrip, renderApp, submit } from "@/test/renderApp";

// A real response from the Django API. The backend tests check that it still produces this shape;
// here it is compared with the demo adapter, whose output is checked against types.ts.
function differences(a: unknown, b: unknown, path = "analysis"): string[] {
  if (a === null || b === null) return [];
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length && b.length ? differences(a[0], b[0], `${path}[]`) : [];
  }
  if (typeof a === "object" && typeof b === "object") {
    const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
    const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
    return [...keys].flatMap((k) =>
      k in x && k in y ? differences(x[k], y[k], `${path}.${k}`) : [`${path}.${k}`],
    );
  }
  return typeof a === typeof b ? [] : [path];
}

it("has the same shape as the TypeScript contract", () => {
  expect(differences(sample, demoAnalysis("mixed"))).toEqual([]);
});

it("renders through the HTTP adapter", async () => {
  const http = createHttpRouteService(
    createApiClient({
      baseUrl: "http://api.test",
      timeoutMs: 1000,
      fetchImpl: async () => new Response(JSON.stringify(sample), { status: 201 }),
    }),
  );
  // The demo adapter only supplies the sample trip button.
  const { user } = renderApp({ ...createMockRouteService(0), analyzeRoute: http.analyzeRoute });
  await fillSampleTrip(user);
  await submit(user);
  const summary = await screen.findByRole("region", { name: "Recommendation" });
  expect(within(summary).getByText(sample.recommendation.headline)).toBeInTheDocument();
  expect(within(summary).getByText(/OSRM, car profile, not truck-specific/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Inspect checkpoint 2" }));
  expect(screen.getByRole("complementary", { name: "Checkpoint details" })).toBeInTheDocument();
});
