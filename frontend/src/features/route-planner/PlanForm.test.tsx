import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/services/api/client";
import { createMockRouteService } from "@/services/mock/mockRouteService";
import { demoAnalysis } from "@/test/fixtures";
import { fillSampleTrip, renderApp, submit } from "@/test/renderApp";

describe("route planning form", () => {
  it("shows validation messages, focuses the first invalid field and does not call the API", async () => {
    const service = createMockRouteService(0);
    const spy = vi.spyOn(service, "analyzeRoute");
    const { user } = renderApp(service);
    await submit(user);
    expect(screen.getByText("Select an origin from the suggestions.")).toBeInTheDocument();
    expect(screen.getByText("Select a destination from the suggestions.")).toBeInTheDocument();
    expect(screen.getByText("Enter the load weight in pounds.")).toBeInTheDocument();
    expect(screen.getByLabelText("Origin")).toHaveFocus();
    expect(spy).not.toHaveBeenCalled();
  });

  it("rejects a negative load and clears the message on edit", async () => {
    const { user } = renderApp();
    await fillSampleTrip(user);
    const weight = screen.getByLabelText("Load weight");
    await user.clear(weight);
    await user.type(weight, "-5");
    await submit(user);
    expect(screen.getByText("Load weight must be greater than 0 lb.")).toBeInTheDocument();
    await user.clear(weight);
    await user.type(weight, "40000");
    expect(screen.queryByText("Load weight must be greater than 0 lb.")).not.toBeInTheDocument();
  });

  it("selects a location with the keyboard", async () => {
    const { user } = renderApp();
    const origin = screen.getByLabelText("Origin");
    await user.type(origin, "den");
    await screen.findByRole("option", { name: "Denver, CO" });
    await user.keyboard("{Enter}");
    expect(origin).toHaveValue("Denver, CO");
    expect(screen.queryByRole("option", { name: "Denver, CO" })).not.toBeInTheDocument();
  });

  it("reports when no location matches", async () => {
    const { user } = renderApp();
    await user.type(screen.getByLabelText("Destination"), "zzz");
    expect(await screen.findByText("No matching locations.")).toBeInTheDocument();
  });

  it("shows a loading state, blocks duplicates and can be cancelled", async () => {
    const service = createMockRouteService(0);
    const spy = vi.spyOn(service, "analyzeRoute").mockImplementation(() => new Promise(() => {}));
    const { user } = renderApp(service);
    await fillSampleTrip(user);
    await submit(user);
    const busy = screen.getByRole("button", { name: "Analyzing routes…" });
    expect(busy).toBeDisabled();
    expect(screen.getByRole("form", { name: "Plan a trip" })).toHaveAttribute("aria-busy", "true");
    await user.click(busy);
    expect(spy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(spy.mock.calls[0]![1]!.aborted).toBe(true);
    expect(screen.getByRole("button", { name: "Analyze routes" })).toBeEnabled();
  });

  it("sends the planned trip to the data service", async () => {
    const service = createMockRouteService(0);
    const spy = vi.spyOn(service, "analyzeRoute").mockResolvedValue(demoAnalysis("clear"));
    const { user } = renderApp(service);
    await fillSampleTrip(user);
    await user.click(screen.getByRole("button", { name: "10 mi" }));
    await submit(user);
    expect(spy.mock.calls[0]![0]).toMatchObject({
      origin: { id: "loc-denver-co" },
      destination: { id: "loc-slc-ut" },
      load_weight_lb: 42_000,
      sampling_interval_mi: 10,
      departure_at: expect.stringMatching(/T06:00:00[+-]\d\d:\d\d$/),
    });
  });

  it("shows backend field errors next to their fields", async () => {
    const service = createMockRouteService(0);
    vi.spyOn(service, "analyzeRoute").mockRejectedValue(
      new ApiError("Invalid request.", 400, "validation_error", {
        load_weight_lb: ["Exceeds the legal limit."],
      }),
    );
    const { user } = renderApp(service);
    await fillSampleTrip(user);
    await submit(user);
    expect(await screen.findByText("Exceeds the legal limit.")).toBeInTheDocument();
    expect(screen.getByLabelText("Load weight")).toHaveAttribute("aria-invalid", "true");
  });

  it("resets the form and results", async () => {
    const { user } = renderApp();
    await fillSampleTrip(user);
    await submit(user);
    await screen.findByRole("region", { name: "Recommendation" });
    await user.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(screen.getByLabelText("Origin")).toHaveValue(""));
    expect(screen.queryByRole("region", { name: "Recommendation" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "How it works" })).toBeInTheDocument();
  });
});
