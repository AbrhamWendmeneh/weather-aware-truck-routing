import { ArrowUpDown, LoaderCircle } from "lucide-react";
import type { FormEvent } from "react";
import { Button } from "@/components/common/Button";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { FieldError, FieldLabel } from "@/components/forms/Field";
import { useRouteService } from "@/services/RouteServiceContext";
import { usePlanner } from "../state/PlannerContext";
import type { PlanField } from "../validation";
import { DepartureField } from "./DepartureField";
import { LocationInput } from "./LocationInput";

const INTERVALS = [
  { value: 10, label: "10 mi" },
  { value: 25, label: "25 mi" },
  { value: 50, label: "50 mi" },
] as const;

const FOCUS_ORDER: [PlanField, string][] = [
  ["origin", "origin"],
  ["destination", "destination"],
  ["departure", "departure-date"],
  ["loadWeight", "load-weight"],
];

export function PlanForm() {
  const { state, dispatch, analyze, cancel } = usePlanner();
  const { demo } = useRouteService();
  const { draft, fieldErrors } = state;
  const pending = state.status === "loading";
  const edit = (patch: Partial<typeof draft>) => dispatch({ type: "edit", patch });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errors = analyze();
    const firstInvalid = FOCUS_ORDER.find(([field]) => errors[field]);
    if (firstInvalid) document.getElementById(firstInvalid[1])?.focus();
  }

  return (
    <form
      noValidate
      aria-label="Plan a trip"
      aria-busy={pending}
      onSubmit={handleSubmit}
      className="panel flex flex-col gap-4 p-4 lg:sticky lg:top-4"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">Plan a trip</h2>
        {demo && (
          <button
            type="button"
            disabled={pending}
            onClick={() => edit({ ...demo.sampleTrip, loadWeight: draft.loadWeight || "42000" })}
            className="font-medium text-brand underline underline-offset-2 disabled:opacity-55"
          >
            Fill sample trip
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <LocationInput
          id="origin"
          label="Origin"
          value={draft.origin}
          onChange={(origin) => edit({ origin })}
          error={fieldErrors.origin}
          disabled={pending}
        />
        <button
          type="button"
          disabled={pending || (!draft.origin && !draft.destination)}
          onClick={() => edit({ origin: draft.destination, destination: draft.origin })}
          className="inline-flex items-center gap-1.5 self-end text-[0.8125rem] font-medium text-ink-muted hover:text-ink disabled:opacity-55"
        >
          <ArrowUpDown size={14} aria-hidden />
          Swap
        </button>
        <div className="-mt-7">
          <LocationInput
            id="destination"
            label="Destination"
            value={draft.destination}
            onChange={(destination) => edit({ destination })}
            error={fieldErrors.destination}
            disabled={pending}
          />
        </div>
      </div>

      <DepartureField
        date={draft.date}
        time={draft.time}
        error={fieldErrors.departure}
        disabled={pending}
        onChange={edit}
      />

      <div>
        <FieldLabel htmlFor="load-weight" hint="pounds (lb)">
          Load weight
        </FieldLabel>
        <div className="relative">
          <input
            id="load-weight"
            type="number"
            inputMode="numeric"
            min={1}
            className="input pr-10"
            placeholder="42000"
            value={draft.loadWeight}
            disabled={pending}
            aria-invalid={!!fieldErrors.loadWeight}
            aria-describedby={fieldErrors.loadWeight ? "load-weight-error" : undefined}
            onChange={(e) => edit({ loadWeight: e.target.value })}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-ink-muted"
          >
            lb
          </span>
        </div>
        <FieldError id="load-weight-error" message={fieldErrors.loadWeight} />
      </div>

      <div>
        <p className="mb-1 font-medium">Weather sampling interval</p>
        <SegmentedControl
          label="Weather sampling interval"
          options={INTERVALS}
          value={draft.interval}
          onChange={(interval) => edit({ interval })}
          disabled={pending}
        />
        <FieldError id="interval-error" message={fieldErrors.interval} />
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="flex-1">
          {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden />}
          {pending ? "Analyzing routes…" : "Analyze routes"}
        </Button>
        {pending ? (
          <Button variant="secondary" onClick={cancel}>
            Cancel
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => dispatch({ type: "reset" })}>
            Reset
          </Button>
        )}
      </div>
    </form>
  );
}
