import { ChevronLeft, ChevronRight, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/common/Button";
import { RiskBadge } from "@/components/common/Risk";
import { Notice } from "@/components/feedback/Notice";
import {
  usePlanner,
  useSelectedCheckpoint,
  useSelectedRoute,
} from "@/features/route-planner/state/PlannerContext";
import { checkpointForecast, viewLabel } from "@/features/weather-analysis/forecast";
import { formatCoordinates, formatDateTimeZone, formatMiles } from "@/utils/format";
import { CheckpointTimeline } from "./CheckpointTimeline";
import { WeatherRows } from "./WeatherRows";

/** Side panel next to the map on desktop, bottom drawer on smaller screens. */
export function CheckpointPanel() {
  const route = useSelectedRoute();
  const checkpoint = useSelectedCheckpoint();
  const { state, dispatch } = usePlanner();
  if (!route || !checkpoint) return null;

  const forecast = checkpointForecast(checkpoint, state.corridorMode, state.forecastOffsetH);
  const weather = forecast ? Object.values(forecast.weather) : [null];
  const missing = weather.some((v) => v === null);
  const override = forecast?.risk.load_wind_override;
  const index = route.checkpoints.indexOf(checkpoint);
  const go = (step: number) =>
    dispatch({ type: "selectCheckpoint", id: route.checkpoints[index + step]?.id ?? null });

  const location: [string, string][] = [
    ["Distance from origin", formatMiles(checkpoint.distance_from_origin_mi, 1)],
    ["Coordinates", formatCoordinates(checkpoint.coordinates)],
    ["Estimated arrival", formatDateTimeZone(checkpoint.eta)],
    ["Forecast time", forecast ? formatDateTimeZone(forecast.valid_at) : "Unavailable"],
  ];

  return (
    <aside
      aria-label="Checkpoint details"
      className="fixed inset-x-0 bottom-0 z-40 max-h-[72vh] overflow-y-auto border-t-2 border-brand bg-surface shadow-[0_-4px_16px_rgb(22_33_44/0.2)] lg:static lg:max-h-none lg:w-80 lg:shrink-0 lg:border-t-0 lg:border-l lg:border-line lg:shadow-none"
    >
      <div className="sticky top-0 flex items-center gap-1 border-b border-line bg-surface py-2 pr-2 pl-4">
        <div className="mr-auto">
          <h3 className="font-semibold">
            Checkpoint {checkpoint.sequence} of {route.checkpoints.length}
          </h3>
          <p className="text-[0.8125rem] text-ink-muted">
            Route {route.label} · {checkpoint.id}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous checkpoint"
          disabled={index === 0}
          onClick={() => go(-1)}
        >
          <ChevronLeft size={18} aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next checkpoint"
          disabled={index === route.checkpoints.length - 1}
          onClick={() => go(1)}
        >
          <ChevronRight size={18} aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close checkpoint details"
          onClick={() => dispatch({ type: "selectCheckpoint", id: null })}
        >
          <X size={18} aria-hidden />
        </Button>
      </div>

      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold">Overall risk</p>
            <p className="text-[0.8125rem] text-ink-muted">
              {viewLabel(state.corridorMode, state.forecastOffsetH)}
            </p>
          </div>
          <RiskBadge risk={forecast?.risk.overall ?? "unknown"} />
        </div>

        {missing && (
          <Notice tone="caution" icon={TriangleAlert} title="Readings missing">
            Unavailable values are not zero. Treat this point as unassessed.
          </Notice>
        )}

        <div>
          <h4 className="font-semibold">Conditions and risk</h4>
          <WeatherRows forecast={forecast} />
          <div className="border-t border-line pt-2">
            <p className="text-[0.8125rem] text-ink-muted">Load-related wind override</p>
            <p>
              {!override
                ? "Unavailable"
                : override.applied
                  ? (override.reason ?? "Applied")
                  : "Not applied"}
            </p>
          </div>
        </div>

        <CheckpointTimeline checkpoint={checkpoint} />

        <div>
          <h4 className="font-semibold">Location and timing</h4>
          <dl className="mt-1 space-y-1.5">
            {location.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[0.8125rem] text-ink-muted">{label}</dt>
                <dd className="font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </aside>
  );
}
