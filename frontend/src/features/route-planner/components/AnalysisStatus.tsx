import { CircleAlert, PencilLine, TriangleAlert } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Notice } from "@/components/feedback/Notice";
import { usePlanner } from "../state/PlannerContext";
import { differsFromRequest } from "../validation";

/** Everything the user should know about the analysis on screen before reading it. */
export function AnalysisStatus() {
  const { state, dispatch, analyze } = usePlanner();
  const { analysis, status, errorMessage, draft } = state;

  if (status === "loading") return null;

  if (status === "error") {
    return (
      <Notice
        tone="danger"
        icon={CircleAlert}
        title="Route analysis failed"
        role="alert"
        actions={
          <>
            <Button size="sm" onClick={() => analyze()}>
              Try again
            </Button>
            {analysis && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => dispatch({ type: "dismissError" })}
              >
                Show previous results
              </Button>
            )}
          </>
        }
      >
        {errorMessage}
      </Notice>
    );
  }

  if (!analysis) return null;
  const { forecast_coverage: coverage, routes } = analysis;

  return (
    <>
      {differsFromRequest(draft, analysis.request) && (
        <Notice
          tone="neutral"
          icon={PencilLine}
          title="Trip details changed"
          role="status"
          actions={
            <Button size="sm" onClick={() => analyze()}>
              Analyze again
            </Button>
          }
        >
          The results below are for the previous trip details.
        </Notice>
      )}
      {routes.length > 0 && !coverage.is_complete && (
        <Notice
          tone="caution"
          icon={TriangleAlert}
          title={`Partial results: forecast complete at ${coverage.checkpoints_with_data} of ${coverage.checkpoints_total} checkpoints (${coverage.percent}%)`}
          role="status"
        >
          Stretches without enough data are marked Unknown. Do not read them as low risk.
        </Notice>
      )}
    </>
  );
}
