import { ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";
import type { RouteAnalysis } from "@/services/api/types";
import { formatDateTimeZone, formatDuration, formatMiles, formatScore } from "@/utils/format";
import { OUTCOME_PRESENTATION } from "../recommendationStatus";

const TONES = {
  good: { icon: ShieldCheck, edge: "border-l-good", text: "text-good" },
  caution: { icon: TriangleAlert, edge: "border-l-caution", text: "text-caution" },
  danger: { icon: ShieldX, edge: "border-l-danger", text: "text-danger" },
} as const;

export function RecommendationSummary({ analysis }: { analysis: RouteAnalysis }) {
  const { recommendation, metadata } = analysis;
  const route = analysis.routes.find((r) => r.id === analysis.recommended_route_id);
  const { tone, kicker } = OUTCOME_PRESENTATION[recommendation.outcome];
  const { icon: Icon, edge, text } = TONES[tone];
  const miles = route?.risk_summary.miles_by_level;

  const metrics =
    route && miles
      ? [
          ["Travel time", formatDuration(route.duration_min)],
          ["Distance", formatMiles(route.distance_mi, 1)],
          ["High risk", formatMiles(miles.high, 1)],
          ["Severe risk", formatMiles(miles.severe, 1)],
          ["No Travel", formatMiles(miles.no_travel, 1)],
          ["Unknown", formatMiles(miles.unknown, 1)],
          ["Average risk score", formatScore(route.risk_summary.average_score)],
        ]
      : [];

  return (
    <section aria-label="Recommendation" className={`panel border-l-4 p-4 ${edge}`}>
      <p className={`flex items-center gap-2 font-semibold ${text}`}>
        <Icon size={18} aria-hidden />
        {kicker}
      </p>
      <h2 className="mt-1 text-lg leading-snug font-semibold">{recommendation.headline}</h2>
      {metrics.length > 0 && (
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 xl:grid-cols-7">
          {metrics.map(([label, value]) => (
            <div key={label}>
              <dt className="text-[0.8125rem] text-ink-muted">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {recommendation.reasons.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 pl-5">
          {recommendation.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[0.8125rem] text-ink-muted">
        {metadata.weather_provider} ·{" "}
        {metadata.forecast_issued_at
          ? `Forecast issued ${formatDateTimeZone(metadata.forecast_issued_at)}`
          : `Retrieved ${formatDateTimeZone(metadata.generated_at)}`}
      </p>
      <p className="text-[0.8125rem] text-ink-muted">
        Routing: {metadata.routing.provider}, {metadata.routing.profile} profile
        {metadata.routing.truck_specific ? "" : ", not truck-specific"}.{" "}
        {metadata.routing.limitations.join(" ")}
      </p>
    </section>
  );
}
