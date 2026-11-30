import { CheckpointTable } from "@/features/checkpoints/components/CheckpointTable";
import { RecommendationSummary } from "@/features/route-comparison/components/RecommendationSummary";
import { RouteComparison } from "@/features/route-comparison/components/RouteComparison";
import { AnalysisStatus } from "../components/AnalysisStatus";
import { GettingStarted } from "../components/GettingStarted";
import { MapWorkspace } from "../components/MapWorkspace";
import { PlanForm } from "../components/PlanForm";
import { ResultsSkeleton } from "../components/ResultsSkeleton";
import { usePlanner } from "../state/PlannerContext";

export function PlannerPage() {
  const { analysis, status } = usePlanner().state;
  return (
    <main className="mx-auto max-w-[1800px] px-4 py-4 lg:px-6">
      <h1 className="sr-only">Route Planner</h1>
      <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <PlanForm />
        <div className="flex min-w-0 flex-col gap-4">
          <AnalysisStatus />
          <MapWorkspace />
          {status === "loading" && <ResultsSkeleton />}
          {status === "idle" && !analysis && <GettingStarted />}
          {status === "idle" && analysis && (
            <>
              <RecommendationSummary analysis={analysis} />
              {analysis.routes.length > 0 && <RouteComparison analysis={analysis} />}
              <CheckpointTable />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
