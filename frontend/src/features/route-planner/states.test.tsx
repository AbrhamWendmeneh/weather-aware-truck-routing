import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/services/api/client";
import { createHttpRouteService } from "@/services/api/routes";
import { createMockRouteService } from "@/services/mock/mockRouteService";
import { demoAnalysis } from "@/test/fixtures";
import { analyzeScenario, fillSampleTrip, renderApp, submit } from "@/test/renderApp";

const summary = () => screen.getByRole("region", { name: "Recommendation" });

describe("recommendation display", () => {
  it("shows a route that meets the criteria with the supplied reasons", async () => {
    await analyzeScenario("clear");
    const { recommendation } = demoAnalysis("clear");
    expect(within(summary()).getByText("Recommended route")).toBeInTheDocument();
    expect(within(summary()).getByText(recommendation.headline)).toBeInTheDocument();
    for (const reason of recommendation.reasons) {
      expect(within(summary()).getByText(reason)).toBeInTheDocument();
    }
  });

  it("never recommends a route when all contain No-Travel segments", async () => {
    await analyzeScenario("winter_storm");
    expect(within(summary()).getByText("No safe route")).toBeInTheDocument();
    expect(screen.getAllByText("Not advised")).toHaveLength(3);
    expect(screen.queryByText(/^Recommended/)).not.toBeInTheDocument();
  });

  it("marks recommendations with missing data as provisional", async () => {
    await analyzeScenario("incomplete");
    expect(within(summary()).getByText("Provisional recommendation")).toBeInTheDocument();
    expect(screen.getByText(/^Partial results: forecast complete at/)).toBeInTheDocument();
    expect(screen.queryByText("Recommended route")).not.toBeInTheDocument();
  });

  it("handles an analysis without routes", async () => {
    await analyzeScenario("no_routes");
    expect(within(summary()).getByText("No routes")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });
});

describe("application states", () => {
  it("starts with guidance and a visible demo notice", () => {
    renderApp();
    expect(screen.getByRole("region", { name: "How it works" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Demo mode" })).toBeInTheDocument();
  });

  it("shows no demo controls with the HTTP adapter", () => {
    renderApp(createHttpRouteService(createApiClient({ baseUrl: "http://api", timeoutMs: 1 })));
    expect(screen.queryByRole("region", { name: "Demo mode" })).not.toBeInTheDocument();
    expect(screen.queryByText("Fill sample trip")).not.toBeInTheDocument();
  });

  it("shows an actionable error and recovers on retry", async () => {
    const service = createMockRouteService(0);
    service.demo!.setScenario("service_error");
    const { user } = renderApp(service);
    await fillSampleTrip(user);
    await submit(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("temporarily unavailable");
    service.demo!.setScenario("clear");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("region", { name: "Recommendation" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("hides old results when a new analysis fails, and can bring them back", async () => {
    const { user, service } = await analyzeScenario("clear");
    vi.spyOn(service, "analyzeRoute").mockRejectedValueOnce(new Error("boom"));
    await submit(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
    expect(screen.queryByRole("region", { name: "Recommendation" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show previous results" }));
    expect(summary()).toBeInTheDocument();
  });
});
