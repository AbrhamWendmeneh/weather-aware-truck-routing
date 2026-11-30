import { LngLatBounds, type Map as MapLibreMap } from "maplibre-gl";
import { Layers, MapPinOff, Maximize } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/common/Button";
import type { RouteAnalysis } from "@/services/api/types";
import type { MapView } from "./mapData";
import { updateRouteData } from "./mapLayers";
import { useMapInstance } from "./useMapInstance";
import { useMapInteractions } from "./useMapInteractions";
import { useMapMarkers } from "./useMapMarkers";

interface RouteMapProps extends MapView {
  onSelectRoute: (id: string) => void;
  onSelectCheckpoint: (id: string) => void;
  onToggleAlternatives: () => void;
}

function fitToRoutes(map: MapLibreMap, analysis: RouteAnalysis, animate: boolean) {
  const bounds = new LngLatBounds();
  for (const route of analysis.routes) {
    for (const position of route.geometry.coordinates) bounds.extend(position);
  }
  if (bounds.isEmpty()) {
    bounds.extend(analysis.request.origin.coordinates);
    bounds.extend(analysis.request.destination.coordinates);
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const side = Math.min(70, map.getContainer().clientWidth * 0.1);
  map.fitBounds(bounds, {
    padding: { top: 72, bottom: 48, left: side, right: side },
    duration: reduced || !animate ? 0 : 500,
  });
}

export default function RouteMap(props: RouteMapProps) {
  const { analysis, selectedRouteId, selectedCheckpointId, mode, offsetHours, showAlternatives } =
    props;
  const { onSelectRoute, onSelectCheckpoint, onToggleAlternatives } = props;
  const { containerRef, map, issue, unsupported, retry } = useMapInstance();

  useMapInteractions(map, { onSelectRoute, onSelectCheckpoint });
  useMapMarkers(map, { analysis, selectedRouteId, showAlternatives, onSelectRoute });

  useEffect(() => {
    if (!map) return;
    updateRouteData(map, {
      analysis,
      selectedRouteId,
      selectedCheckpointId,
      mode,
      offsetHours,
      showAlternatives,
    });
  }, [map, analysis, selectedRouteId, selectedCheckpointId, mode, offsetHours, showAlternatives]);

  // Keep all routes framed (including when the map resizes) until the user moves the map.
  const userMoved = useRef(false);
  const fit = useCallback(
    (animate = true) => {
      if (!map || !analysis) return;
      userMoved.current = false;
      fitToRoutes(map, analysis, animate);
    },
    [map, analysis],
  );

  useEffect(() => {
    if (!map) return;
    fit();
    const onMove = (e: { originalEvent?: unknown }) => {
      if (e.originalEvent) userMoved.current = true;
    };
    const onResize = () => {
      if (!userMoved.current) fit(false);
    };
    map.on("movestart", onMove);
    map.on("resize", onResize);
    return () => {
      map.off("movestart", onMove);
      map.off("resize", onResize);
    };
  }, [map, fit]);

  // Bring a checkpoint chosen from the table or strip into view.
  useEffect(() => {
    if (!map || !selectedCheckpointId) return;
    const target = analysis?.routes
      .find((r) => r.id === selectedRouteId)
      ?.checkpoints.find((c) => c.id === selectedCheckpointId);
    if (target && !map.getBounds().contains(target.coordinates)) {
      map.easeTo({ center: target.coordinates, duration: 400 });
    }
  }, [map, analysis, selectedRouteId, selectedCheckpointId]);

  const hasRoutes = !!analysis && analysis.routes.length > 0;

  return (
    <>
      <div
        ref={containerRef}
        className="absolute inset-0"
        role="region"
        aria-label="Interactive route and weather map"
        data-map-ready={map !== null}
        data-basemap={issue ?? "ok"}
      />
      {hasRoutes && map && (
        <div className="absolute right-12 top-2.5 flex gap-1.5">
          <Button variant="secondary" size="sm" aria-label="Fit routes" onClick={() => fit()}>
            <Maximize size={14} aria-hidden />
            <span className="hidden sm:inline">Fit routes</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            aria-label={showAlternatives ? "Hide other routes" : "Show other routes"}
            onClick={onToggleAlternatives}
          >
            <Layers size={14} aria-hidden />
            <span className="hidden sm:inline">
              {showAlternatives ? "Hide others" : "Show others"}
            </span>
          </Button>
        </div>
      )}
      {!map && !unsupported && (
        <p
          role="status"
          className="absolute inset-0 grid place-items-center bg-canvas text-ink-muted"
        >
          Loading map…
        </p>
      )}
      {(unsupported || issue) && (
        <div
          role="alert"
          className="absolute bottom-9 left-3 flex max-w-sm items-center gap-3 rounded border border-caution/40 bg-caution-tint px-3 py-2 text-[0.8125rem] text-caution shadow-raised"
        >
          <MapPinOff size={16} className="shrink-0" aria-hidden />
          <span>
            {unsupported
              ? "This browser could not start the map (WebGL is unavailable). Route details are still listed on this page."
              : issue === "fallback"
                ? "The basemap provider is unavailable. Routes and checkpoints are shown without it."
                : "Some basemap tiles failed to load."}
          </span>
          <Button variant="secondary" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      )}
    </>
  );
}
