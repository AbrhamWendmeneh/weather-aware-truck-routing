import { usePlanner } from "@/features/route-planner/state/PlannerContext";
import type { Checkpoint } from "@/services/api/types";
import { formatDateTime } from "@/utils/format";
import { RISK_LABEL, RISK_SWATCH } from "@/utils/risk";

/** Supplied 0-48 h risk at one checkpoint. Choosing a cell moves the forecast slider. */
export function CheckpointTimeline({ checkpoint }: { checkpoint: Checkpoint }) {
  const { state, dispatch } = usePlanner();
  return (
    <div>
      <h4 className="font-semibold">Next 48 hours here</h4>
      <div className="mt-2 flex h-6 gap-px">
        {checkpoint.forecast_timeline.map((f) => {
          const current =
            state.corridorMode === "forecast" && f.offset_hours === state.forecastOffsetH;
          const label = `+${f.offset_hours} h, ${formatDateTime(f.valid_at)}: ${RISK_LABEL[f.risk.overall]}`;
          return (
            <button
              key={f.offset_hours}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={current}
              onClick={() => dispatch({ type: "setOffset", hours: f.offset_hours })}
              className={`min-w-0 flex-1 ${RISK_SWATCH[f.risk.overall]} aria-pressed:outline-2 aria-pressed:outline-offset-1 aria-pressed:outline-ink`}
            />
          );
        })}
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-xs text-ink-muted tabular-nums">
        <span>+0 h</span>
        <span>+{checkpoint.forecast_timeline.at(-1)?.offset_hours ?? 0} h</span>
      </div>
    </div>
  );
}
