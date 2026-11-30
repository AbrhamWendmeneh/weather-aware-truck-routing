import { FlaskConical } from "lucide-react";
import { useSyncExternalStore } from "react";
import type { DemoControls } from "@/services";
import { useRouteService } from "@/services/RouteServiceContext";

/** Rendered only when the active adapter exposes demo controls. */
export function DemoNotice() {
  const { demo } = useRouteService();
  return demo ? <DemoBar demo={demo} /> : null;
}

function DemoBar({ demo }: { demo: DemoControls }) {
  const scenarioId = useSyncExternalStore(demo.subscribe, demo.getScenarioId);
  const scenario = demo.scenarios.find((s) => s.id === scenarioId);
  return (
    <section aria-label="Demo mode" className="border-b border-caution/25 bg-caution-tint">
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 text-caution lg:px-6">
        <p className="flex items-center gap-2">
          <FlaskConical size={16} className="shrink-0" aria-hidden />
          <span>
            <strong className="font-semibold">Demo mode.</strong> Sample routes and weather for{" "}
            {demo.regionLabel}. Not live data; do not use for real trips.
          </span>
        </p>
        <label className="flex items-center gap-2">
          <span className="whitespace-nowrap">Scenario for next analysis</span>
          <select
            value={scenarioId}
            onChange={(e) => demo.setScenario(e.target.value)}
            title={scenario?.description}
            className="h-8 rounded border border-caution/50 bg-surface px-2 text-ink"
          >
            {demo.scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
