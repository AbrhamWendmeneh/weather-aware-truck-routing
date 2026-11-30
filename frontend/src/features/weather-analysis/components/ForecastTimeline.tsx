import { RiskLegend } from "@/components/common/Risk";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { usePlanner, useSelectedRoute } from "@/features/route-planner/state/PlannerContext";
import type { RouteAnalysis } from "@/services/api/types";
import { formatDateTimeZone, formatMiles } from "@/utils/format";
import { offsetToIso, truckProgress } from "../forecast";
import { CorridorStrip } from "./CorridorStrip";

const MODES = [
  { value: "eta", label: "At truck arrival" },
  { value: "forecast", label: "At a set time" },
] as const;

const MAX_OFFSET_H = 48;

export function ForecastTimeline({ analysis }: { analysis: RouteAnalysis }) {
  const { state, dispatch } = usePlanner();
  const route = useSelectedRoute();
  const { corridorMode, forecastOffsetH } = state;
  const { forecast_step_hours: step, data_source: source } = analysis.metadata;
  const max = Math.min(MAX_OFFSET_H, analysis.metadata.forecast_horizon_hours);
  const validAt = offsetToIso(analysis.request.departure_at, forecastOffsetH);
  const reached = route ? truckProgress(route, validAt) : null;
  const ticks = [0, 12, 24, 36, 48].filter((h) => h <= max);

  return (
    <section aria-label="Weather forecast timeline" className="border-t border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="font-semibold">Corridor weather</h2>
          <p className="text-[0.8125rem] text-ink-muted">
            {corridorMode === "eta"
              ? "Each point shows the forecast for when the truck gets there."
              : "The whole corridor at one moment. Move the slider to see it change."}
          </p>
        </div>
        <SegmentedControl
          label="Forecast view"
          options={MODES}
          value={corridorMode}
          onChange={(mode) => dispatch({ type: "setMode", mode })}
        />
      </div>

      <div className="mt-3 grid items-center gap-x-6 gap-y-2 md:grid-cols-[13rem_minmax(0,1fr)]">
        <div
          className={corridorMode === "eta" ? "text-ink-muted" : ""}
          data-testid="forecast-readout"
        >
          <p className="text-lg font-semibold tabular-nums">Departure +{forecastOffsetH} h</p>
          <p className="text-[0.8125rem]">{formatDateTimeZone(validAt)}</p>
        </div>
        <div>
          <input
            type="range"
            className="w-full accent-brand"
            aria-label="Forecast offset in hours from departure"
            aria-valuetext={`Departure plus ${forecastOffsetH} hours, ${formatDateTimeZone(validAt)}`}
            min={0}
            max={max}
            step={step}
            value={forecastOffsetH}
            onChange={(e) => dispatch({ type: "setOffset", hours: Number(e.target.value) })}
          />
          <div aria-hidden className="flex justify-between text-xs text-ink-muted tabular-nums">
            {ticks.map((h) => (
              <span key={h}>+{h} h</span>
            ))}
          </div>
        </div>
      </div>

      {route && (
        <div className="mt-3">
          <CorridorStrip route={route} />
          {corridorMode === "forecast" && reached && (
            <p className="text-[0.8125rem] text-ink-muted">
              {reached === route.checkpoints.at(-1)
                ? "Truck is scheduled to have arrived by this time."
                : `Truck is scheduled to be past checkpoint ${reached.sequence} (${formatMiles(reached.distance_from_origin_mi)}) at this time.`}
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <RiskLegend />
        <p className="text-[0.8125rem] text-ink-muted">
          Built from {source === "demo" ? "demo " : ""}checkpoint forecasts. Not radar.
        </p>
      </div>
    </section>
  );
}
