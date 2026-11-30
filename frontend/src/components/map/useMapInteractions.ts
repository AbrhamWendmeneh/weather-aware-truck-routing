import { Popup, type Map as MapLibreMap, type MapMouseEvent } from "maplibre-gl";
import { useEffect } from "react";
import { formatMiles } from "@/utils/format";
import { RISK_LABEL } from "@/utils/risk";
import type { CheckpointProps, RouteProps } from "./mapData";
import { CHECKPOINT_LAYER, HIT_LAYER } from "./mapLayers";

interface Handlers {
  onSelectRoute: (id: string) => void;
  onSelectCheckpoint: (id: string) => void;
}

/** Click and hover behavior. Checkpoints win over the route line beneath them. */
export function useMapInteractions(
  map: MapLibreMap | null,
  { onSelectRoute, onSelectCheckpoint }: Handlers,
) {
  useEffect(() => {
    if (!map) return;
    const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 12 });

    const featureAt = (e: MapMouseEvent) =>
      map.queryRenderedFeatures(e.point, { layers: [CHECKPOINT_LAYER] })[0] ??
      map.queryRenderedFeatures(e.point, { layers: [HIT_LAYER] })[0];

    const onClick = (e: MapMouseEvent) => {
      const feature = featureAt(e);
      if (!feature) return;
      if (feature.layer.id === CHECKPOINT_LAYER) {
        onSelectCheckpoint((feature.properties as CheckpointProps).id);
      } else {
        onSelectRoute((feature.properties as RouteProps).routeId);
      }
    };
    const onMove = (e: MapMouseEvent) => {
      const feature = featureAt(e);
      map.getCanvas().style.cursor = feature ? "pointer" : "";
      if (feature?.layer.id !== CHECKPOINT_LAYER || feature.geometry.type !== "Point") {
        popup.remove();
        return;
      }
      const p = feature.properties as CheckpointProps;
      const [lon = 0, lat = 0] = feature.geometry.coordinates;
      popup
        .setLngLat([lon, lat])
        .setText(`Checkpoint ${p.sequence} · ${formatMiles(p.miles)} · ${RISK_LABEL[p.risk]}`)
        .addTo(map);
    };
    const onLeave = () => popup.remove();

    map.on("click", onClick);
    map.on("mousemove", onMove);
    map.on("mouseout", onLeave);
    return () => {
      map.off("click", onClick);
      map.off("mousemove", onMove);
      map.off("mouseout", onLeave);
      popup.remove();
    };
  }, [map, onSelectRoute, onSelectCheckpoint]);
}
