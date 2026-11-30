import type { RouteAnalysis } from "@/services/api/types";
import { defaultPlan, fromRequest, type PlanFormErrors, type PlanFormValues } from "../validation";

/** "eta": conditions when the truck reaches each point. "forecast": one moment, whole corridor. */
export type CorridorMode = "eta" | "forecast";

export interface PlannerState {
  draft: PlanFormValues;
  fieldErrors: PlanFormErrors;
  status: "idle" | "loading" | "error";
  errorMessage: string | null;
  analysis: RouteAnalysis | null;
  selectedRouteId: string | null;
  selectedCheckpointId: string | null;
  corridorMode: CorridorMode;
  forecastOffsetH: number;
  showAlternatives: boolean;
  /** Session-only; newest first. */
  history: RouteAnalysis[];
}

export type PlannerAction =
  | { type: "edit"; patch: Partial<PlanFormValues> }
  | { type: "invalid"; errors: PlanFormErrors }
  | { type: "started" }
  | { type: "cancelled" }
  | { type: "failed"; message: string; errors: PlanFormErrors }
  | { type: "dismissError" }
  | { type: "loaded"; analysis: RouteAnalysis }
  | { type: "reopen"; analysis: RouteAnalysis }
  | { type: "reset" }
  | { type: "selectRoute"; id: string }
  | { type: "selectCheckpoint"; id: string | null }
  | { type: "setOffset"; hours: number }
  | { type: "setMode"; mode: CorridorMode }
  | { type: "toggleAlternatives" };

const HISTORY_LIMIT = 20;

export function initialPlannerState(): PlannerState {
  return {
    draft: defaultPlan(),
    fieldErrors: {},
    status: "idle",
    errorMessage: null,
    analysis: null,
    selectedRouteId: null,
    selectedCheckpointId: null,
    corridorMode: "eta",
    forecastOffsetH: 0,
    showAlternatives: true,
    history: [],
  };
}

function show(state: PlannerState, analysis: RouteAnalysis): PlannerState {
  return {
    ...state,
    status: "idle",
    errorMessage: null,
    fieldErrors: {},
    analysis,
    selectedRouteId: analysis.recommended_route_id ?? analysis.routes[0]?.id ?? null,
    selectedCheckpointId: null,
    corridorMode: "eta",
    forecastOffsetH: 0,
  };
}

export function plannerReducer(state: PlannerState, action: PlannerAction): PlannerState {
  switch (action.type) {
    case "edit": {
      const fieldErrors = { ...state.fieldErrors };
      for (const key of Object.keys(action.patch)) {
        delete fieldErrors[
          key === "date" || key === "time" ? "departure" : (key as keyof PlanFormErrors)
        ];
      }
      return { ...state, draft: { ...state.draft, ...action.patch }, fieldErrors };
    }
    case "invalid":
      return { ...state, fieldErrors: action.errors };
    case "started":
      return { ...state, status: "loading", errorMessage: null, fieldErrors: {} };
    case "cancelled":
      return { ...state, status: "idle" };
    case "failed":
      return {
        ...state,
        status: "error",
        errorMessage: action.message,
        fieldErrors: action.errors,
      };
    case "dismissError":
      return { ...state, status: "idle", errorMessage: null };
    case "loaded":
      return {
        ...show(state, action.analysis),
        history: [
          action.analysis,
          ...state.history.filter((h) => h.id !== action.analysis.id),
        ].slice(0, HISTORY_LIMIT),
      };
    case "reopen":
      return { ...show(state, action.analysis), draft: fromRequest(action.analysis.request) };
    case "reset":
      return { ...initialPlannerState(), history: state.history };
    case "selectRoute":
      return state.selectedRouteId === action.id
        ? state
        : { ...state, selectedRouteId: action.id, selectedCheckpointId: null };
    case "selectCheckpoint":
      return { ...state, selectedCheckpointId: action.id };
    case "setOffset":
      return { ...state, forecastOffsetH: action.hours, corridorMode: "forecast" };
    case "setMode":
      return { ...state, corridorMode: action.mode };
    case "toggleAlternatives":
      return { ...state, showAlternatives: !state.showAlternatives };
  }
}
