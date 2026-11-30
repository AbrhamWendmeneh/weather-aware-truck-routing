import { usePlanner } from "@/features/route-planner/state/PlannerContext";
import type { RouteAnalysis } from "@/services/api/types";
import { RouteCard } from "./RouteCard";

export function RouteComparison({ analysis }: { analysis: RouteAnalysis }) {
  const { state, dispatch } = usePlanner();
  return (
    <section aria-labelledby="comparison-title">
      <h2 id="comparison-title" className="text-base font-semibold">
        Compare routes
      </h2>
      <p className="mb-3 text-ink-muted">Risk miles use the forecast for when the truck arrives.</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {analysis.routes.map((route) => (
          <RouteCard
            key={route.id}
            route={route}
            analysis={analysis}
            selected={route.id === state.selectedRouteId}
            onSelect={() => dispatch({ type: "selectRoute", id: route.id })}
          />
        ))}
      </div>
    </section>
  );
}
