import type { LocationRef, RoutePlanRequest, SamplingIntervalMiles } from "@/services/api/types";
import { toDateInput, toLocalIsoWithOffset, toTimeInput } from "@/utils/format";

export interface PlanFormValues {
  origin: LocationRef | null;
  destination: LocationRef | null;
  date: string;
  time: string;
  loadWeight: string;
  interval: SamplingIntervalMiles;
}

export type PlanField = "origin" | "destination" | "departure" | "loadWeight" | "interval";
export type PlanFormErrors = Partial<Record<PlanField, string>>;

/** Allow a short grace window so a departure set to "now" is still accepted. */
const PAST_GRACE_MS = 15 * 60_000;

export function defaultPlan(now: Date = new Date()): PlanFormValues {
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return {
    origin: null,
    destination: null,
    date: toDateInput(tomorrow),
    time: "06:00",
    loadWeight: "",
    interval: 25,
  };
}

export function validatePlan(values: PlanFormValues, now: Date = new Date()): PlanFormErrors {
  const errors: PlanFormErrors = {};
  if (!values.origin) errors.origin = "Select an origin from the suggestions.";
  if (!values.destination) errors.destination = "Select a destination from the suggestions.";
  if (values.origin && values.destination && values.origin.id === values.destination.id) {
    errors.destination = "Destination must be different from the origin.";
  }

  if (!values.date || !values.time) {
    errors.departure = "Enter a departure date and time.";
  } else {
    const iso = toLocalIsoWithOffset(values.date, values.time);
    if (!iso) errors.departure = "Enter a valid departure date and time.";
    else if (new Date(iso).getTime() < now.getTime() - PAST_GRACE_MS) {
      errors.departure = "Departure cannot be in the past.";
    }
  }

  const raw = values.loadWeight.trim();
  const weight = Number(raw);
  if (raw === "") errors.loadWeight = "Enter the load weight in pounds.";
  else if (!Number.isFinite(weight)) errors.loadWeight = "Load weight must be a number.";
  else if (weight <= 0) errors.loadWeight = "Load weight must be greater than 0 lb.";
  return errors;
}

/** Returns null when the form is not valid enough to describe a trip. */
export function toRequest(values: PlanFormValues): RoutePlanRequest | null {
  const departure = toLocalIsoWithOffset(values.date, values.time);
  if (!values.origin || !values.destination || !departure) return null;
  return {
    origin: values.origin,
    destination: values.destination,
    departure_at: departure,
    load_weight_lb: Number(values.loadWeight),
    sampling_interval_mi: values.interval,
  };
}

export function fromRequest(request: RoutePlanRequest): PlanFormValues {
  const departure = new Date(request.departure_at);
  return {
    origin: request.origin,
    destination: request.destination,
    date: toDateInput(departure),
    time: toTimeInput(departure),
    loadWeight: String(request.load_weight_lb),
    interval: request.sampling_interval_mi,
  };
}

/** True when the form no longer describes the trip that was analyzed. */
export function differsFromRequest(values: PlanFormValues, request: RoutePlanRequest): boolean {
  const current = toRequest(values);
  if (!current) return true;
  return (
    current.origin.id !== request.origin.id ||
    current.destination.id !== request.destination.id ||
    new Date(current.departure_at).getTime() !== new Date(request.departure_at).getTime() ||
    current.load_weight_lb !== request.load_weight_lb ||
    current.sampling_interval_mi !== request.sampling_interval_mi
  );
}

const API_FIELDS: Record<string, PlanField> = {
  origin: "origin",
  destination: "destination",
  departure_at: "departure",
  load_weight_lb: "loadWeight",
  sampling_interval_mi: "interval",
};

/** Map backend field errors (`error.details`) onto form fields. */
export function fromApiDetails(details: Record<string, string[]> | undefined): PlanFormErrors {
  const errors: PlanFormErrors = {};
  for (const [key, messages] of Object.entries(details ?? {})) {
    const field = API_FIELDS[key.split(".")[0] ?? ""];
    if (field && messages[0]) errors[field] = messages[0];
  }
  return errors;
}
