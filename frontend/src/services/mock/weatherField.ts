import type { Position, WeatherMeasurements } from "@/services/api/types";
import type { DemoScenario } from "./fixtures/scenarios";

export const HORIZON_H = 48;
export const STEP_H = 3;

export const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;

/** Deterministic demo weather at a place and time. Same inputs always give the same output. */
export function weatherAt(
  pos: Position,
  hoursFromDeparture: number,
  scenario: DemoScenario,
): WeatherMeasurements {
  if (hoursFromDeparture > HORIZON_H) {
    return { wind_speed_mph: null, rain_in_per_hr: null, snow_in_per_hr: null };
  }
  let wind = scenario.baselineWindMph;
  let rain = 0;
  let snow = 0;
  for (const s of scenario.systems) {
    const cx = s.center[0] + s.velocity[0] * hoursFromDeparture;
    const cy = s.center[1] + s.velocity[1] * hoursFromDeparture;
    const spatial = Math.exp(-((pos[0] - cx) ** 2 + (pos[1] - cy) ** 2) / (2 * s.radiusDeg ** 2));
    const temporal = Math.exp(-(((hoursFromDeparture - s.peakHour) / s.widthHours) ** 2));
    const k = spatial * temporal;
    wind += s.peak[0] * k;
    rain += s.peak[1] * k;
    snow += s.peak[2] * k;
  }
  const result: WeatherMeasurements = {
    wind_speed_mph: Math.round(wind),
    rain_in_per_hr: round(rain, 2),
    snow_in_per_hr: round(snow, 2),
  };
  for (const gap of scenario.gaps) {
    const inside =
      pos[0] >= gap.minLon && pos[0] <= gap.maxLon && pos[1] >= gap.minLat && pos[1] <= gap.maxLat;
    if (inside) for (const field of gap.missing) result[field] = null;
  }
  return result;
}

export function isComplete(w: WeatherMeasurements): boolean {
  return w.wind_speed_mph !== null && w.rain_in_per_hr !== null && w.snow_in_per_hr !== null;
}
