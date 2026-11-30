import type { Position, WeatherMeasurements } from "@/services/api/types";

/**
 * Deterministic weather systems for the demo. Each is a moving Gaussian field whose intensity
 * rises and falls over time. These are illustrative, not real forecasts.
 */
export interface WeatherSystem {
  center: Position;
  /** Degrees per hour [lon, lat]. */
  velocity: [number, number];
  radiusDeg: number;
  /** Peak [wind mph, rain in/hr, snow in/hr] added at the center. */
  peak: [number, number, number];
  /** Hours after departure. */
  peakHour: number;
  widthHours: number;
}

/** Area where the given measurements are missing from the demo forecast. */
export interface CoverageGap {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
  missing: (keyof WeatherMeasurements)[];
}

export interface DemoScenario {
  id: "mixed" | "winter_storm" | "clear" | "incomplete" | "no_routes" | "service_error";
  label: string;
  description: string;
  baselineWindMph: number;
  systems: WeatherSystem[];
  gaps: CoverageGap[];
}

const ALL: CoverageGap["missing"] = ["wind_speed_mph", "rain_in_per_hr", "snow_in_per_hr"];

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "mixed",
    label: "Mixed conditions",
    description:
      "Wyoming blizzard with No-Travel segments, mountain snow on I-70, and a data gap on US-40.",
    baselineWindMph: 9,
    systems: [
      {
        center: [-107.6, 41.8],
        velocity: [0.12, 0],
        radiusDeg: 0.8,
        peak: [46, 0, 2.4],
        peakHour: 6,
        widthHours: 14,
      },
      {
        center: [-106.15, 39.62],
        velocity: [0, 0],
        radiusDeg: 0.3,
        peak: [24, 0, 0.8],
        peakHour: 2,
        widthHours: 9,
      },
      {
        center: [-106.7, 40.4],
        velocity: [0.02, 0],
        radiusDeg: 0.35,
        peak: [30, 0, 1.6],
        peakHour: 4,
        widthHours: 10,
      },
      {
        center: [-110.9, 39.7],
        velocity: [0.02, 0.01],
        radiusDeg: 0.5,
        peak: [14, 0.35, 0],
        peakHour: 9,
        widthHours: 8,
      },
    ],
    gaps: [{ minLon: -109.3, maxLon: -108.3, minLat: 40.1, maxLat: 40.6, missing: ALL }],
  },
  {
    id: "winter_storm",
    label: "No safe route",
    description: "A regional winter storm puts No-Travel conditions on every alternative.",
    baselineWindMph: 14,
    systems: [
      {
        center: [-108.4, 40.4],
        velocity: [0.03, 0],
        radiusDeg: 2.2,
        peak: [50, 0, 2.8],
        peakHour: 8,
        widthHours: 30,
      },
    ],
    gaps: [],
  },
  {
    id: "clear",
    label: "Mostly clear",
    description: "Light winds and a brief shower near Grand Junction. Full coverage.",
    baselineWindMph: 7,
    systems: [
      {
        center: [-108.6, 39.1],
        velocity: [0, 0],
        radiusDeg: 0.4,
        peak: [8, 0.2, 0],
        peakHour: 5,
        widthHours: 5,
      },
    ],
    gaps: [],
  },
  {
    id: "incomplete",
    label: "Incomplete forecast",
    description: "Every route has missing readings: no data in the west, no snow data mid-route.",
    baselineWindMph: 10,
    systems: [
      {
        center: [-105.9, 40.4],
        velocity: [0.02, 0],
        radiusDeg: 0.9,
        peak: [16, 0.15, 0.2],
        peakHour: 3,
        widthHours: 10,
      },
    ],
    gaps: [
      { minLon: -111, maxLon: -109.4, minLat: 38, maxLat: 43, missing: ALL },
      { minLon: -108.2, maxLon: -107.4, minLat: 38, maxLat: 43, missing: ["snow_in_per_hr"] },
    ],
  },
  {
    id: "no_routes",
    label: "No alternatives found",
    description: "The analysis succeeds but returns no drivable alternatives.",
    baselineWindMph: 0,
    systems: [],
    gaps: [],
  },
  {
    id: "service_error",
    label: "Service failure",
    description: "The routing service responds with an error.",
    baselineWindMph: 0,
    systems: [],
    gaps: [],
  },
];
