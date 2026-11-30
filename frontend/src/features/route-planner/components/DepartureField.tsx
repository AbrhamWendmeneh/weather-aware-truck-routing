import { FieldError, FieldLabel } from "@/components/forms/Field";
import { formatDateTimeZone, toLocalIsoWithOffset } from "@/utils/format";
import type { PlanFormValues } from "../validation";

interface DepartureFieldProps {
  date: string;
  time: string;
  error: string | undefined;
  disabled: boolean;
  onChange: (patch: Partial<Pick<PlanFormValues, "date" | "time">>) => void;
}

export function DepartureField({ date, time, error, disabled, onChange }: DepartureFieldProps) {
  const iso = date && time ? toLocalIsoWithOffset(date, time) : null;
  return (
    <div>
      <FieldLabel htmlFor="departure-date">Departure</FieldLabel>
      <div className="grid grid-cols-[1.25fr_1fr] gap-2">
        <input
          id="departure-date"
          type="date"
          className="input"
          value={date}
          disabled={disabled}
          aria-label="Departure date"
          aria-invalid={!!error}
          aria-describedby={error ? "departure-error" : "departure-summary"}
          onChange={(e) => onChange({ date: e.target.value })}
        />
        <input
          id="departure-time"
          type="time"
          className="input"
          value={time}
          disabled={disabled}
          aria-label="Departure time"
          aria-invalid={!!error}
          onChange={(e) => onChange({ time: e.target.value })}
        />
      </div>
      {error ? (
        <FieldError id="departure-error" message={error} />
      ) : (
        <p id="departure-summary" className="mt-1 text-[0.8125rem] text-ink-muted">
          {iso ? `${formatDateTimeZone(iso)}, your local time` : "Choose a date and time"}
        </p>
      )}
    </div>
  );
}
