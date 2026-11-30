import { useEffect, useState } from "react";
import type { LocationRef } from "@/services/api/types";
import { useRouteService } from "@/services/RouteServiceContext";

const DEBOUNCE_MS = 180;

interface SearchResult {
  query: string;
  options: LocationRef[];
  error: string | null;
}

/** Debounced location lookup. Stale requests are aborted. */
export function useLocationSearch(query: string, enabled: boolean) {
  const service = useRouteService();
  const [result, setResult] = useState<SearchResult | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      service
        .searchLocations(query, controller.signal)
        .then((options) => {
          if (!controller.signal.aborted) setResult({ query, options, error: null });
        })
        .catch((e: unknown) => {
          if (controller.signal.aborted) return;
          const error = e instanceof Error ? e.message : "Location search failed.";
          setResult({ query, options: [], error });
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [service, query, enabled]);

  return {
    options: result?.options ?? [],
    error: result?.error ?? null,
    loading: enabled && result?.query !== query,
  };
}
