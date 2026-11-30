import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from "react";
import { ApiError } from "@/services/api/client";
import { useRouteService } from "@/services/RouteServiceContext";
import { fromApiDetails, toRequest, validatePlan, type PlanFormErrors } from "../validation";
import {
  initialPlannerState,
  plannerReducer,
  type PlannerAction,
  type PlannerState,
} from "./plannerReducer";

interface PlannerContextValue {
  state: PlannerState;
  dispatch: Dispatch<PlannerAction>;
  /** Validates and analyzes the current form. Returns the validation errors, if any. */
  analyze: () => PlanFormErrors;
  cancel: () => void;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

export function PlannerProvider({ children }: { children: ReactNode }) {
  const service = useRouteService();
  const [state, dispatch] = useReducer(plannerReducer, undefined, initialPlannerState);
  const inFlight = useRef<AbortController | null>(null);

  const analyze = useCallback((): PlanFormErrors => {
    if (inFlight.current) return {};
    const errors = validatePlan(state.draft);
    const request = toRequest(state.draft);
    if (Object.keys(errors).length > 0 || !request) {
      dispatch({ type: "invalid", errors });
      return errors;
    }

    const controller = new AbortController();
    inFlight.current = controller;
    dispatch({ type: "started" });
    service
      .analyzeRoute(request, controller.signal)
      .then((analysis) => {
        if (!controller.signal.aborted) dispatch({ type: "loaded", analysis });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        dispatch({
          type: "failed",
          message: error instanceof Error ? error.message : "The analysis could not be completed.",
          errors: error instanceof ApiError ? fromApiDetails(error.details) : {},
        });
      })
      .finally(() => {
        if (inFlight.current === controller) inFlight.current = null;
      });
    return {};
  }, [service, state.draft]);

  const cancel = useCallback(() => {
    inFlight.current?.abort();
    inFlight.current = null;
    dispatch({ type: "cancelled" });
  }, []);

  useEffect(() => () => inFlight.current?.abort(), []);

  const value = useMemo(() => ({ state, dispatch, analyze, cancel }), [state, analyze, cancel]);
  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error("usePlanner must be used inside PlannerProvider");
  return ctx;
}

export function useSelectedRoute() {
  const { analysis, selectedRouteId } = usePlanner().state;
  return analysis?.routes.find((r) => r.id === selectedRouteId) ?? null;
}

export function useSelectedCheckpoint() {
  const route = useSelectedRoute();
  const { selectedCheckpointId } = usePlanner().state;
  return route?.checkpoints.find((c) => c.id === selectedCheckpointId) ?? null;
}
