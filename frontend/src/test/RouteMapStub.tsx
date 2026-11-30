import {
  checkpointFeatures,
  routeFeatures,
  segmentFeatures,
  type MapView,
} from "@/components/map/mapData";

interface StubProps extends MapView {
  onSelectRoute: (id: string) => void;
  onSelectCheckpoint: (id: string) => void;
}

export function RouteMapStub(props: StubProps) {
  const selected = segmentFeatures(props).features.filter((f) => f.properties.selected);
  return (
    <div data-testid="map" data-segment-risks={selected.map((f) => f.properties.risk).join(",")}>
      {routeFeatures(props).features.map(({ properties: p }) => (
        <button
          key={p.routeId}
          aria-label={`map route ${p.routeId}`}
          aria-pressed={p.selected}
          onClick={() => props.onSelectRoute(p.routeId)}
        />
      ))}
      {checkpointFeatures(props).features.map(({ properties: p }) => (
        <button
          key={p.id}
          aria-label={`map checkpoint ${p.sequence}`}
          aria-pressed={p.selected}
          onClick={() => props.onSelectCheckpoint(p.id)}
        />
      ))}
    </div>
  );
}
