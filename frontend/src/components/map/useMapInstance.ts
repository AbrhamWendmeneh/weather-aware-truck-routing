import { Map as MapLibreMap, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FALLBACK_STYLE,
  MAP_DEFAULT_VIEW,
  MAP_STYLE_TIMEOUT_MS,
  MAP_STYLE_URL,
} from "@/config/map";
import { addRouteLayers } from "./mapLayers";

setWorkerUrl(workerUrl);

/** "fallback" = provider style failed; "tiles" = some basemap data is missing. */
export type BasemapIssue = "fallback" | "tiles" | null;

/** Owns the MapLibre lifecycle. `map` is non-null once the route layers are ready. */
export function useMapInstance() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [issue, setIssue] = useState<BasemapIssue>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let instance: MapLibreMap;
    try {
      instance = new MapLibreMap({
        container,
        style: MAP_STYLE_URL,
        center: MAP_DEFAULT_VIEW.center,
        zoom: MAP_DEFAULT_VIEW.zoom,
        // Full text on wide maps; MapLibre collapses it to an info button on narrow ones.
        attributionControl: {},
      });
    } catch {
      setUnsupported(true);
      return;
    }

    let styleReady = false;
    let usingFallback = false;
    const switchToFallback = () => {
      if (styleReady || usingFallback) return;
      usingFallback = true;
      setIssue("fallback");
      instance.setStyle(FALLBACK_STYLE, { diff: false });
    };
    const timeout = setTimeout(switchToFallback, MAP_STYLE_TIMEOUT_MS);

    instance.addControl(new NavigationControl({ showCompass: false }), "top-right");
    instance.on("style.load", () => {
      if (styleReady) return;
      styleReady = true;
      clearTimeout(timeout);
      addRouteLayers(instance);
      setMap(instance);
    });
    instance.on("error", () => {
      if (!styleReady) switchToFallback();
      else if (!usingFallback) setIssue("tiles");
    });

    return () => {
      clearTimeout(timeout);
      setMap(null);
      instance.remove();
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setIssue(null);
    setUnsupported(false);
    setAttempt((n) => n + 1);
  }, []);

  return { containerRef, map, issue, unsupported, retry };
}
