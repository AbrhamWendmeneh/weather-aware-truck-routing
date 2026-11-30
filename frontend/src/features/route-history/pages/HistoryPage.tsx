import { Link, useNavigate } from "react-router";
import { Button } from "@/components/common/Button";
import { usePlanner } from "@/features/route-planner/state/PlannerContext";
import { formatDateTimeZone, formatPounds } from "@/utils/format";

export function HistoryPage() {
  const { state, dispatch, cancel } = usePlanner();
  const navigate = useNavigate();

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 lg:px-6">
      <h1 className="text-xl font-semibold">Route History</h1>
      <p className="mt-1 text-ink-muted">
        Analyses from this browser session. They are not saved and are cleared when you reload.
      </p>
      {state.history.length === 0 ? (
        <div className="panel mt-6 px-6 py-12 text-center">
          <h2 className="text-base font-semibold">No trips analyzed yet</h2>
          <p className="mt-1 text-ink-muted">Trips you analyze will be listed here.</p>
          <Link to="/" className="mt-3 inline-block font-medium text-brand underline">
            Plan a trip
          </Link>
        </div>
      ) : (
        <ul className="panel mt-6 divide-y divide-line">
          {state.history.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <h2 className="font-semibold">
                  {a.request.origin.label} to {a.request.destination.label}
                </h2>
                <p className="text-ink-muted">
                  Departs {formatDateTimeZone(a.request.departure_at)} ·{" "}
                  {formatPounds(a.request.load_weight_lb)} · every {a.request.sampling_interval_mi}{" "}
                  mi
                </p>
                <p className="mt-1">{a.recommendation.headline}</p>
                <p className="mt-1 text-[0.8125rem] text-ink-muted">
                  {a.metadata.weather_provider}
                </p>
              </div>
              <Button
                variant="secondary"
                onClick={() => {
                  cancel();
                  dispatch({ type: "reopen", analysis: a });
                  void navigate("/");
                }}
              >
                Open in planner
              </Button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
