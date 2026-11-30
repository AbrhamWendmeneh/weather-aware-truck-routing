import { Marker, type Map as MapLibreMap } from "maplibre-gl";
import { useEffect } from "react";
import type { RouteAnalysis } from "@/services/api/types";

interface MarkerOptions {
  analysis: RouteAnalysis | null;
  selectedRouteId: string | null;
  showAlternatives: boolean;
  onSelectRoute: (id: string) => void;
}

/** Origin and destination labels, plus a clickable letter on each visible route. */
export function useMapMarkers(
  map: MapLibreMap | null,
  { analysis, selectedRouteId, showAlternatives, onSelectRoute }: MarkerOptions,
) {
  useEffect(() => {
    if (!map || !analysis) return;
    const markers: Marker[] = [];

    for (const [role, place] of [
      ["Origin", analysis.request.origin],
      ["Destination", analysis.request.destination],
    ] as const) {
      const element = document.createElement("div");
      element.className = "map-endpoint";
      element.textContent = `${role}: ${place.label}`;
      markers.push(
        new Marker({ element, anchor: "bottom", offset: [0, -12] })
          .setLngLat(place.coordinates)
          .addTo(map),
      );
    }

    for (const route of analysis.routes) {
      if (!showAlternatives && route.id !== selectedRouteId) continue;
      const middle = route.geometry.coordinates[Math.floor(route.geometry.coordinates.length / 2)];
      if (!middle) continue;
      const element = document.createElement("button");
      element.type = "button";
      element.className = "map-route-label";
      element.textContent = route.label;
      element.setAttribute("aria-label", `Select route ${route.label} on map`);
      element.setAttribute("aria-pressed", String(route.id === selectedRouteId));
      element.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectRoute(route.id);
      });
      markers.push(
        new Marker({ element, anchor: "bottom", offset: [0, -12] }).setLngLat(middle).addTo(map),
      );
    }

    return () => markers.forEach((m) => m.remove());
  }, [map, analysis, selectedRouteId, showAlternatives, onSelectRoute]);
}
