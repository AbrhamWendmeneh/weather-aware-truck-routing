import { RiskSwatch } from "@/components/common/Risk";
import type { RouteAlternative, RouteAnalysis } from "@/services/api/types";
import { formatDateTimeZone, formatDuration, formatMiles, formatScore } from "@/utils/format";
import { RISK_DISPLAY_ORDER, RISK_LABEL } from "@/utils/risk";
import { RiskMileageBar } from "./RiskMileageBar";
import { RouteStatusBadge } from "./RouteStatusBadge";

interface RouteCardProps {
  route: RouteAlternative;
  analysis: RouteAnalysis;
  selected: boolean;
  onSelect: () => void;
}

export function RouteCard({ route, analysis, selected, onSelect }: RouteCardProps) {
  const { risk_summary: risk, forecast_coverage: coverage } = route;
  return (
    <article
      aria-label={`Route ${route.label}, ${route.name}`}
      className={`panel flex flex-col p-4 ${selected ? "border-brand ring-1 ring-brand" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-semibold">
          {route.label}. {route.name}
        </h3>
        <RouteStatusBadge route={route} analysis={analysis} />
      </div>
      <p className="text-ink-muted">via {route.via}</p>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
        <div>
          <dt className="text-[0.8125rem] text-ink-muted">Travel time</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {formatDuration(route.duration_min)}
          </dd>
        </div>
        <div>
          <dt className="text-[0.8125rem] text-ink-muted">Distance</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {formatMiles(route.distance_mi, 1)}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[0.8125rem] text-ink-muted">Estimated arrival</dt>
          <dd className="font-medium">{formatDateTimeZone(route.eta)}</dd>
        </div>
      </dl>

      <div className="mt-4">
        <RiskMileageBar route={route} />
        <dl className="mt-2">
          {RISK_DISPLAY_ORDER.map((level) => {
            const miles = risk.miles_by_level[level];
            return (
              <div
                key={level}
                className={`flex items-center justify-between py-0.5 ${miles === 0 ? "text-ink-muted" : "font-medium"}`}
              >
                <dt className="flex items-center gap-2">
                  <RiskSwatch risk={level} />
                  {RISK_LABEL[level]}
                </dt>
                <dd className="tabular-nums">{formatMiles(miles, 1)}</dd>
              </div>
            );
          })}
        </dl>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 border-t border-line pt-3">
        <div>
          <dt className="text-[0.8125rem] text-ink-muted">Average risk score</dt>
          <dd className="font-medium tabular-nums">{formatScore(risk.average_score)}</dd>
        </div>
        <div>
          <dt className="text-[0.8125rem] text-ink-muted">Forecast coverage</dt>
          <dd className={`font-medium tabular-nums ${coverage.is_complete ? "" : "text-caution"}`}>
            {coverage.percent}% ({coverage.checkpoints_with_data} of {coverage.checkpoints_total})
          </dd>
        </div>
      </dl>

      <button
        type="button"
        aria-pressed={selected}
        aria-label={`View route ${route.label} on map`}
        onClick={onSelect}
        className="mt-4 h-9 rounded border border-line-strong font-medium hover:bg-sunken aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white"
      >
        {selected ? "Viewing on map" : "View on map"}
      </button>
    </article>
  );
}
