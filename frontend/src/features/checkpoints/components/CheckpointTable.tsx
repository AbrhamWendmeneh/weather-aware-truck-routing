import { RiskBadge } from "@/components/common/Risk";
import { usePlanner, useSelectedRoute } from "@/features/route-planner/state/PlannerContext";
import { checkpointForecast, viewLabel } from "@/features/weather-analysis/forecast";
import { formatDateTime, formatMeasurement, formatMiles } from "@/utils/format";

const HEADERS = ["Checkpoint", "Distance", "Est. arrival", "Wind", "Rain", "Snow", "Overall risk"];

export function CheckpointTable() {
  const route = useSelectedRoute();
  const { state, dispatch } = usePlanner();
  if (!route) return null;
  const { corridorMode, forecastOffsetH, selectedCheckpointId } = state;

  return (
    <section aria-labelledby="checkpoints-title">
      <h2 id="checkpoints-title" className="text-base font-semibold">
        Checkpoints on route {route.label}
      </h2>
      <p className="mb-3 text-ink-muted">
        {route.checkpoints.length} checkpoints ·{" "}
        {viewLabel(corridorMode, forecastOffsetH).toLowerCase()}
      </p>
      <div className="panel max-h-96 overflow-auto">
        <table className="w-full text-left whitespace-nowrap tabular-nums">
          <thead>
            <tr>
              {HEADERS.map((h) => (
                <th
                  key={h}
                  scope="col"
                  className="sticky top-0 bg-sunken px-4 py-2 font-medium text-ink-muted shadow-[inset_0_-1px_var(--color-line)]"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {route.checkpoints.map((cp) => {
              const f = checkpointForecast(cp, corridorMode, forecastOffsetH);
              const selected = cp.id === selectedCheckpointId;
              return (
                <tr key={cp.id} className={selected ? "bg-brand-tint" : "hover:bg-sunken"}>
                  <td className="px-4 py-1.5">
                    <button
                      type="button"
                      aria-pressed={selected}
                      aria-label={`Inspect checkpoint ${cp.sequence}`}
                      onClick={() => {
                        dispatch({ type: "selectCheckpoint", id: cp.id });
                        document
                          .getElementById("map-workspace")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="font-medium text-brand underline underline-offset-2"
                    >
                      CP {String(cp.sequence).padStart(2, "0")}
                    </button>
                  </td>
                  <td className="px-4">{formatMiles(cp.distance_from_origin_mi, 1)}</td>
                  <td className="px-4">{formatDateTime(cp.eta)}</td>
                  <td className="px-4">
                    {formatMeasurement(f?.weather.wind_speed_mph ?? null, "mph", 1)}
                  </td>
                  <td className="px-4">
                    {formatMeasurement(f?.weather.rain_in_per_hr ?? null, "in/hr", 3)}
                  </td>
                  <td className="px-4">
                    {formatMeasurement(f?.weather.snow_in_per_hr ?? null, "in/hr", 3)}
                  </td>
                  <td className="px-4">
                    <RiskBadge risk={f?.risk.overall ?? "unknown"} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
