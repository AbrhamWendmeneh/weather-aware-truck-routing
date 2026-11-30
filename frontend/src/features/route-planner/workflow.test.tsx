import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { formatMeasurement, formatMiles } from "@/utils/format";
import { demoAnalysis } from "@/test/fixtures";
import { analyzeScenario } from "@/test/renderApp";

const card = (name: RegExp) => screen.getByRole("article", { name });

describe("route selection", () => {
  it("lists three alternatives and starts on the recommended one", async () => {
    await analyzeScenario("mixed");
    expect(screen.getAllByRole("article")).toHaveLength(3);
    const b = card(/Route B/);
    expect(within(b).getByText("Recommended, caution")).toBeInTheDocument();
    expect(within(b).getByRole("button")).toHaveAttribute("aria-pressed", "true");
  });

  it("shows the supplied risk miles on each card", async () => {
    await analyzeScenario("mixed");
    for (const route of demoAnalysis("mixed").routes) {
      const el = card(new RegExp(`Route ${route.label},`));
      for (const miles of Object.values(route.risk_summary.miles_by_level)) {
        expect(within(el).getAllByText(formatMiles(miles, 1)).length).toBeGreaterThan(0);
      }
    }
  });

  it("selecting a route updates map and checkpoints but not the recommendation", async () => {
    const { user } = await analyzeScenario("mixed");
    await user.click(screen.getByRole("button", { name: "View route A on map" }));
    expect(await screen.findByRole("button", { name: "map route route-i80" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // The others stay on the map.
    expect(screen.getByRole("button", { name: "map route route-i70" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Checkpoints on route A" })).toBeInTheDocument();
    expect(within(card(/Route B/)).getByText("Recommended, caution")).toBeInTheDocument();
    expect(within(card(/Route A/)).getByText("Not advised")).toBeInTheDocument();
  });

  it("can be changed from the map", async () => {
    const { user } = await analyzeScenario("mixed");
    await user.click(await screen.findByRole("button", { name: "map route route-us40" }));
    expect(within(card(/Route C/)).getByRole("button")).toHaveAttribute("aria-pressed", "true");
  });
});

describe("checkpoint selection", () => {
  it("opens details from the table and steps through checkpoints", async () => {
    const { user } = await analyzeScenario("mixed");
    const cp = demoAnalysis("mixed").routes[1]!.checkpoints[3]!;
    await user.click(screen.getByRole("button", { name: "Inspect checkpoint 4" }));
    const panel = screen.getByRole("complementary", { name: "Checkpoint details" });
    expect(within(panel).getByText("Checkpoint 4 of 23")).toBeInTheDocument();
    expect(
      within(panel).getByText(formatMeasurement(cp.at_eta.weather.wind_speed_mph, "mph", 1)),
    ).toBeInTheDocument();
    expect(within(panel).getByText("75.0 mi")).toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: "Next checkpoint" }));
    expect(within(panel).getByText("Checkpoint 5 of 23")).toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: "Close checkpoint details" }));
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });

  it("opens details from the map and clears when the route changes", async () => {
    const { user } = await analyzeScenario("mixed");
    await user.click(await screen.findByRole("button", { name: "map checkpoint 6" }));
    expect(screen.getByText("Checkpoint 6 of 23")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View route C on map" }));
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });

  it("shows missing readings as unavailable, never zero", async () => {
    const { user } = await analyzeScenario("mixed");
    await user.click(screen.getByRole("button", { name: "View route C on map" }));
    const route = demoAnalysis("mixed").routes[2]!;
    const gap = route.checkpoints.find((c) => c.at_eta.weather.wind_speed_mph === null)!;
    await user.click(screen.getByRole("button", { name: `Inspect checkpoint ${gap.sequence}` }));
    const panel = screen.getByRole("complementary");
    expect(within(panel).getAllByText("Unavailable")).toHaveLength(3);
    expect(within(panel).getByText("Readings missing")).toBeInTheDocument();
    expect(within(panel).queryByText(/^0/)).not.toBeInTheDocument();
  });

  it("explains the load-related wind override", async () => {
    const { user } = await analyzeScenario("mixed");
    const route = demoAnalysis("mixed").routes[0]!;
    const cp = route.checkpoints.find((c) => c.at_eta.risk.load_wind_override.applied)!;
    await user.click(screen.getByRole("button", { name: "View route A on map" }));
    await user.click(screen.getByRole("button", { name: `Inspect checkpoint ${cp.sequence}` }));
    expect(screen.getByText(cp.at_eta.risk.load_wind_override.reason!)).toBeInTheDocument();
  });
});

describe("forecast slider", () => {
  it("changes the readout, strip, map and table data", async () => {
    await analyzeScenario("mixed");
    const map = await screen.findByTestId("map");
    const strip = () =>
      within(screen.getByRole("group", { name: "Route B risk by mile" }))
        .getAllByRole("button", { hidden: true })
        .map((b) => b.dataset["risk"])
        .join(",");
    const atArrival = strip();
    expect(map.dataset["segmentRisks"]).toBe(atArrival);

    const slider = screen.getByRole("slider");
    expect(slider).toHaveAttribute("min", "0");
    expect(slider).toHaveAttribute("max", "48");
    fireEvent.change(slider, { target: { value: "24" } });

    expect(screen.getByTestId("forecast-readout")).toHaveTextContent("Departure +24 h");
    const expected = demoAnalysis("mixed")
      .routes[1]!.segments.map((s) => s.forecast_timeline.find((f) => f.offset_hours === 24)!.risk)
      .join(",");
    expect(strip()).toBe(expected);
    expect(strip()).not.toBe(atArrival);
    expect(map.dataset["segmentRisks"]).toBe(expected);
    expect(screen.getByText("23 checkpoints · departure +24 h")).toBeInTheDocument();
  });

  it("can return to conditions at truck arrival", async () => {
    const { user } = await analyzeScenario("mixed");
    fireEvent.change(screen.getByRole("slider"), { target: { value: "6" } });
    await user.click(screen.getByRole("button", { name: "At truck arrival" }));
    expect(screen.getByText("23 checkpoints · at truck arrival")).toBeInTheDocument();
  });
});

describe("session history", () => {
  it("reopens a previous analysis and restores its form", async () => {
    const { user } = await analyzeScenario("mixed");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    await user.click(screen.getByRole("link", { name: "Route History" }));
    await user.click(screen.getByRole("button", { name: "Open in planner" }));
    expect(screen.getByLabelText("Origin")).toHaveValue("Denver, CO");
    expect(screen.getByRole("region", { name: "Recommendation" })).toBeInTheDocument();
    expect(screen.queryByText("Trip details changed")).not.toBeInTheDocument();
  });
});
