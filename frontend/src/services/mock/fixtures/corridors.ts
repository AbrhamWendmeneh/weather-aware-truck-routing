import type { Position } from "@/services/api/types";
import data from "./corridors.json";

/**
 * Demo region: Denver, CO to Salt Lake City, UT.
 * Geometry, distance and base duration were captured once from the public OSRM demo server
 * (map data (c) OpenStreetMap contributors, ODbL) and simplified. They are static: nothing is
 * fetched at runtime and the durations are car-profile estimates, not truck ETAs.
 */
export interface CorridorFixture {
  id: string;
  label: string;
  name: string;
  via: string;
  distance_mi: number;
  duration_min: number;
  coordinates: Position[];
}

export const DEMO_CORRIDORS = data as CorridorFixture[];
