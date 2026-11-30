import { usePlanner } from "@/features/route-planner/state/PlannerContext";
import type { RouteAnalysis } from "@/services/api/types";
import { formatDuration } from "@/utils/format";
import { isRecommended, OUTCOME_PRESENTATION } from "../recommendationStatus";

/** Compact route switcher that stays with the map. */
export function RouteTabs({ analysis }: { analysis: RouteAnalysis }) {
  const { state, dispatch } = usePlanner();
  return (
    <div
      role="group"
      aria-label="Route shown on map"
      className="flex overflow-x-auto border-b border-line"
    >
      {analysis.routes.map((route) => {
        const note = isRecommended(route, analysis)
          ? OUTCOME_PRESENTATION[analysis.recommendation.outcome].badge
          : route.recommendation_status === "not_advised"
            ? "Not advised"
            : null;
        return (
          <button
            key={route.id}
            type="button"
            aria-pressed={route.id === state.selectedRouteId}
            onClick={() => dispatch({ type: "selectRoute", id: route.id })}
            className="group flex min-w-60 flex-1 items-center gap-3 border-r border-b-3 border-line border-b-transparent px-4 py-2.5 text-left last:border-r-0 hover:bg-sunken aria-pressed:border-b-brand aria-pressed:bg-brand-tint"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded border-2 border-line-strong font-semibold group-aria-pressed:border-brand group-aria-pressed:bg-brand group-aria-pressed:text-white">
              {route.label}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{route.name}</span>
              <span className="block truncate text-[0.8125rem] text-ink-muted">
                {formatDuration(route.duration_min)}
                {note && ` · ${note}`}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
