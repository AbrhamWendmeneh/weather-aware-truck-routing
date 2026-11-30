import type { RecommendationOutcome, RouteAlternative, RouteAnalysis } from "@/services/api/types";

/** How each supplied outcome is presented. The outcome itself is decided by the data service. */
export const OUTCOME_PRESENTATION: Record<
  RecommendationOutcome,
  { tone: "good" | "caution" | "danger"; kicker: string; badge: string }
> = {
  meets_criteria: { tone: "good", kicker: "Recommended route", badge: "Recommended" },
  best_available: {
    tone: "caution",
    kicker: "Recommended with caution",
    badge: "Recommended, caution",
  },
  incomplete_coverage: {
    tone: "caution",
    kicker: "Provisional recommendation",
    badge: "Provisional pick",
  },
  all_routes_no_travel: { tone: "danger", kicker: "No safe route", badge: "Not advised" },
  no_routes: { tone: "danger", kicker: "No routes", badge: "Not advised" },
};

export function isRecommended(route: RouteAlternative, analysis: RouteAnalysis): boolean {
  return route.id === analysis.recommended_route_id;
}
