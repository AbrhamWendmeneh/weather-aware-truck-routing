import { RouterProvider } from "react-router/dom";
import { PlannerProvider } from "@/features/route-planner/state/PlannerContext";
import type { RouteService } from "@/services";
import { RouteServiceProvider } from "@/services/RouteServiceContext";
import { router } from "./router";

export function App({ service }: { service: RouteService }) {
  return (
    <RouteServiceProvider service={service}>
      <PlannerProvider>
        <RouterProvider router={router} />
      </PlannerProvider>
    </RouteServiceProvider>
  );
}
