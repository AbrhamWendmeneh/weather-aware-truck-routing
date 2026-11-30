import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "@/app/routes";
import { PlannerProvider } from "@/features/route-planner/state/PlannerContext";
import type { RouteService } from "@/services";
import { createMockRouteService } from "@/services/mock/mockRouteService";
import { RouteServiceProvider } from "@/services/RouteServiceContext";

export function renderApp(service: RouteService = createMockRouteService(0)) {
  const router = createMemoryRouter(routes);
  const user = userEvent.setup();
  render(
    <RouteServiceProvider service={service}>
      <PlannerProvider>
        <RouterProvider router={router} />
      </PlannerProvider>
    </RouteServiceProvider>,
  );
  return { user, service };
}

type User = ReturnType<typeof userEvent.setup>;

export async function fillSampleTrip(user: User) {
  await user.click(screen.getByRole("button", { name: "Fill sample trip" }));
}

export async function submit(user: User) {
  await user.click(screen.getByRole("button", { name: "Analyze routes" }));
}

/** Full happy path for a demo scenario. */
export async function analyzeScenario(scenarioId: string) {
  const service = createMockRouteService(0);
  service.demo?.setScenario(scenarioId);
  const result = renderApp(service);
  await fillSampleTrip(result.user);
  await submit(result.user);
  await screen.findByRole("region", { name: "Recommendation" });
  return result;
}
