import { ShieldCheck, ShieldX, TriangleAlert } from "lucide-react";
import type { RouteAlternative, RouteAnalysis } from "@/services/api/types";
import { isRecommended, OUTCOME_PRESENTATION } from "../recommendationStatus";

const BASE =
  "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[0.8125rem] font-medium whitespace-nowrap";

export function RouteStatusBadge({
  route,
  analysis,
}: {
  route: RouteAlternative;
  analysis: RouteAnalysis;
}) {
  if (isRecommended(route, analysis)) {
    const { tone, badge } = OUTCOME_PRESENTATION[analysis.recommendation.outcome];
    const Icon = tone === "good" ? ShieldCheck : TriangleAlert;
    const color = tone === "good" ? "bg-good-tint text-good" : "bg-caution-tint text-caution";
    return (
      <span className={`${BASE} ${color}`}>
        <Icon size={14} aria-hidden />
        {badge}
      </span>
    );
  }
  if (route.recommendation_status === "not_advised") {
    return (
      <span className={`${BASE} bg-danger-tint text-danger`}>
        <ShieldX size={14} aria-hidden />
        Not advised
      </span>
    );
  }
  return <span className={`${BASE} bg-canvas text-ink-muted`}>Alternative</span>;
}
