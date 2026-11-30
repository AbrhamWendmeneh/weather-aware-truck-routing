import type { StyleSpecification } from "maplibre-gl";
import { config } from "./env";

export const MAP_STYLE_URL = config.mapStyleUrl;

/** Initial view before any analysis is loaded: continental US. */
export const MAP_DEFAULT_VIEW = { center: [-98.5, 39.5] as [number, number], zoom: 3.4 };

/** How long to wait for the provider's style before falling back to a blank basemap. */
export const MAP_STYLE_TIMEOUT_MS = 12_000;

/** Used when the provider is unreachable, so routes and checkpoints can still be drawn. */
export const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#e9edf0" } }],
};
