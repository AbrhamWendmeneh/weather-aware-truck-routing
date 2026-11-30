/** DEMO-ONLY ranking. Django owns the real ranking and recommendation text. */
import type { Recommendation, RouteAlternative } from "@/services/api/types";
import { averageScore } from "./riskModel";

interface Ranked {
  routes: RouteAlternative[];
  recommendedId: string | null;
  recommendation: Recommendation;
}

const title = (r: RouteAlternative) => `Route ${r.label} (${r.name})`;
const mi = (n: number) => `${Math.round(n).toLocaleString("en-US")} mi`;
const hasNoTravel = (r: RouteAlternative) => r.risk_summary.miles_by_level.no_travel > 0;

/**
 * Fewest severe miles, fewest high miles, lowest average risk, shortest time. Unknown miles count
 * as severe so missing data never makes a route look better.
 */
function compare(a: RouteAlternative, b: RouteAlternative): number {
  const key = (r: RouteAlternative) => {
    const m = r.risk_summary.miles_by_level;
    return [
      Math.round((m.severe + m.unknown) * 10),
      m.high,
      averageScore(m, 4) ?? 0,
      r.duration_min,
    ];
  };
  const [ka, kb] = [key(a), key(b)];
  const i = ka.findIndex((v, n) => v !== kb[n]);
  return i === -1 ? 0 : ka[i]! - kb[i]!;
}

function explain(best: RouteAlternative, routes: RouteAlternative[]): string[] {
  const m = best.risk_summary.miles_by_level;
  const reasons = [
    `Ranked first of the routes without No-Travel segments: ${mi(m.severe)} severe, ${mi(m.high)} high, ${mi(m.unknown)} unknown.`,
  ];
  for (const o of routes) {
    if (o.id === best.id) continue;
    const om = o.risk_summary.miles_by_level;
    if (hasNoTravel(o)) {
      reasons.push(`${title(o)} is excluded: ${mi(om.no_travel)} at No-Travel level.`);
      continue;
    }
    const dt = o.duration_min - best.duration_min;
    const pace =
      dt === 0 ? "takes the same time" : `is ${Math.abs(dt)} min ${dt > 0 ? "slower" : "faster"}`;
    reasons.push(
      `${title(o)} ${pace}, with ${mi(om.severe)} severe, ${mi(om.high)} high and ${mi(om.unknown)} unknown.`,
    );
  }
  const { checkpoints_total: total, checkpoints_with_data: withData } = best.forecast_coverage;
  if (withData < total) {
    reasons.push(
      `Forecast data is incomplete at ${total - withData} of ${total} checkpoints on this route.`,
    );
  }
  return reasons;
}

function recommend(best: RouteAlternative, routes: RouteAlternative[]): Recommendation {
  const m = best.risk_summary.miles_by_level;
  const reasons = explain(best, routes);
  if (!best.forecast_coverage.is_complete || m.unknown > 0) {
    return {
      outcome: "incomplete_coverage",
      headline: `${title(best)} is a provisional choice. Missing forecast data prevents a full safety assessment.`,
      reasons,
    };
  }
  if (m.severe > 0 || m.high > 0) {
    const remaining = [m.high > 0 && "high", m.severe > 0 && "severe"]
      .filter(Boolean)
      .join(" and ");
    return {
      outcome: "best_available",
      headline: `${title(best)} is the best available, but still crosses ${remaining} conditions.`,
      reasons,
    };
  }
  return {
    outcome: "meets_criteria",
    headline: `${title(best)} meets the safety criteria: no high, severe or No-Travel segments.`,
    reasons,
  };
}

export function rankRoutes(routes: RouteAlternative[]): Ranked {
  if (routes.length === 0) {
    return {
      routes,
      recommendedId: null,
      recommendation: {
        outcome: "no_routes",
        headline: "No drivable alternatives were found for this trip.",
        reasons: ["Check the origin and destination, or try a different departure time."],
      },
    };
  }

  const best = routes.filter((r) => !hasNoTravel(r)).sort(compare)[0];

  if (!best) {
    return {
      routes: routes.map((r) => ({ ...r, recommendation_status: "not_advised" })),
      recommendedId: null,
      recommendation: {
        outcome: "all_routes_no_travel",
        headline: "Do not depart as planned. Every route crosses No-Travel conditions.",
        reasons: routes.map(
          (r) => `${title(r)}: ${mi(r.risk_summary.miles_by_level.no_travel)} at No-Travel level.`,
        ),
      },
    };
  }

  return {
    routes: routes.map((r) => ({
      ...r,
      recommendation_status:
        r.id === best.id ? "recommended" : hasNoTravel(r) ? "not_advised" : "alternative",
    })),
    recommendedId: best.id,
    recommendation: recommend(best, routes),
  };
}
