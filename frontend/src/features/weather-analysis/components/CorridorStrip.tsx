import { usePlanner } from "@/features/route-planner/state/PlannerContext";
import type { RouteAlternative } from "@/services/api/types";
import { formatMiles } from "@/utils/format";
import { RISK_LABEL, RISK_SWATCH } from "@/utils/risk";
import { segmentRisk } from "../forecast";

/** The selected route unrolled into a straight line, colored like the map. */
export function CorridorStrip({ route }: { route: RouteAlternative }) {
  const { state, dispatch } = usePlanner();
  const startMile = new Map(route.checkpoints.map((c) => [c.id, c.distance_from_origin_mi]));
  return (
    <div>
      <div
        className="flex h-5 gap-px"
        role="group"
        aria-label={`Route ${route.label} risk by mile`}
      >
        {route.segments.map((s) => {
          const risk = segmentRisk(s, state.corridorMode, state.forecastOffsetH);
          const from = startMile.get(s.start_checkpoint_id) ?? 0;
          const label = `Mile ${Math.round(from)} to ${Math.round(from + s.length_mi)}: ${RISK_LABEL[risk]}`;
          return (
            // Mouse shortcut only; the checkpoint table is the keyboard path to the same action.
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              title={label}
              aria-label={label}
              data-risk={risk}
              onClick={() => dispatch({ type: "selectCheckpoint", id: s.start_checkpoint_id })}
              style={{ flexGrow: s.length_mi, flexBasis: 0 }}
              className={`min-w-0 ${RISK_SWATCH[risk]}`}
            />
          );
        })}
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-xs text-ink-muted tabular-nums">
        <span>Origin</span>
        <span>{formatMiles(route.distance_mi)}</span>
      </div>
    </div>
  );
}
