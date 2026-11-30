import { lazy, Suspense, useCallback } from "react";
import { CheckpointPanel } from "@/features/checkpoints/components/CheckpointPanel";
import { RouteTabs } from "@/features/route-comparison/components/RouteTabs";
import { ForecastTimeline } from "@/features/weather-analysis/components/ForecastTimeline";
import { viewLabel } from "@/features/weather-analysis/forecast";
import { usePlanner } from "../state/PlannerContext";

const RouteMap = lazy(() => import("@/components/map/RouteMap"));

export function MapWorkspace() {
  const { state, dispatch } = usePlanner();
  const { analysis, status } = state;
  // A failed run must not leave the previous trip on the map as if it were the answer.
  const shown = status === "error" ? null : analysis;

  const selectRoute = useCallback(
    (id: string) => dispatch({ type: "selectRoute", id }),
    [dispatch],
  );
  const selectCheckpoint = useCallback(
    (id: string) => dispatch({ type: "selectCheckpoint", id }),
    [dispatch],
  );
  const toggleAlternatives = useCallback(
    () => dispatch({ type: "toggleAlternatives" }),
    [dispatch],
  );

  return (
    <section id="map-workspace" aria-label="Route map" className="panel overflow-hidden">
      {shown && shown.routes.length > 0 && <RouteTabs analysis={shown} />}
      <div className="flex flex-col lg:h-[clamp(420px,62vh,760px)] lg:flex-row">
        <div className="relative h-[52vh] min-h-80 min-w-0 flex-1 bg-canvas lg:h-auto">
          <Suspense
            fallback={
              <p className="grid h-full place-items-center text-ink-muted" role="status">
                Loading map…
              </p>
            }
          >
            <RouteMap
              analysis={shown}
              selectedRouteId={state.selectedRouteId}
              selectedCheckpointId={state.selectedCheckpointId}
              mode={state.corridorMode}
              offsetHours={state.forecastOffsetH}
              showAlternatives={state.showAlternatives}
              onSelectRoute={selectRoute}
              onSelectCheckpoint={selectCheckpoint}
              onToggleAlternatives={toggleAlternatives}
            />
          </Suspense>
          {shown && shown.routes.length > 0 && (
            <p className="pointer-events-none absolute top-3 left-3 rounded bg-surface px-2.5 py-1.5 text-[0.8125rem] font-medium shadow-raised">
              {viewLabel(state.corridorMode, state.forecastOffsetH)}
              {shown.metadata.data_source === "demo" && (
                <span className="text-ink-muted"> · demo data</span>
              )}
            </p>
          )}
          {status === "loading" && (
            <div className="absolute inset-0 z-10 grid place-items-center bg-white/60">
              <span className="rounded bg-surface px-4 py-2 font-medium shadow-raised">
                Analyzing routes…
              </span>
            </div>
          )}
        </div>
        {shown && <CheckpointPanel />}
      </div>
      {shown && shown.routes.length > 0 && <ForecastTimeline analysis={shown} />}
    </section>
  );
}
