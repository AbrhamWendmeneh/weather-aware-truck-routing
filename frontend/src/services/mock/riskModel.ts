/**
 * DEMO-ONLY risk classification. The Django backend owns the authoritative rules; this exists so
 * the demo adapter can return realistic, self-consistent responses. Nothing in the UI imports it.
 * The limits copy backend/routing/risk.py; change that file first.
 */
import type { RiskAssessment, RiskLevel, WeatherMeasurements } from "@/services/api/types";
import { RISK_LEVELS } from "@/services/api/types";

const ORDER: RiskLevel[] = ["low", "moderate", "high", "severe", "no_travel"];
const RISK_SCORE: Record<RiskLevel, number | null> = {
  low: 1,
  moderate: 2,
  high: 3,
  severe: 4,
  no_travel: 5,
  unknown: null,
};
const NO_TRAVEL_LOAD_LB = 30_000;
const SEVERE_LOAD_LB = 40_000;

/** Limits start moderate, high and severe. The last one is the top of severe for rain and snow. */
function band(
  value: number | null,
  limits: readonly number[],
  severeIncludesTop: boolean,
): RiskLevel {
  if (value === null) return "unknown";
  if (severeIncludesTop && value === limits.at(-1)) return "severe";
  const idx = limits.findIndex((l) => value < l);
  return ORDER[idx === -1 ? limits.length : idx] ?? "no_travel";
}

function loadOverride(mph: number | null, lb: number): { wind: RiskLevel; reason: string } | null {
  if (mph === null) return null;
  if (mph >= 45 && mph < 55 && lb > NO_TRAVEL_LOAD_LB) {
    return { wind: "no_travel", reason: "Wind of 45 mph or more with a load over 30,000 lb." };
  }
  if (mph >= 35 && mph < 45 && lb > SEVERE_LOAD_LB) {
    return { wind: "severe", reason: "Wind of 35 mph or more with a load over 40,000 lb." };
  }
  return null;
}

/**
 * Worst known level. When an input is missing, a low or moderate result cannot be trusted (the
 * missing value could be worse), so it is reported as unknown. High and above is always reported.
 */
export function combineRisk(levels: readonly RiskLevel[]): RiskLevel {
  const rank = Math.max(...levels.map((l) => ORDER.indexOf(l)));
  if (levels.includes("unknown") && rank < ORDER.indexOf("high")) return "unknown";
  return ORDER[rank] ?? "unknown";
}

export function classify(weather: WeatherMeasurements, loadWeightLb: number): RiskAssessment {
  const override = loadOverride(weather.wind_speed_mph, loadWeightLb);
  const wind = override?.wind ?? band(weather.wind_speed_mph, [25, 35, 45, 55], false);
  const rain = band(weather.rain_in_per_hr, [0.1, 0.25, 0.5, 1], true);
  const snow = band(weather.snow_in_per_hr, [0.5, 1, 2, 3], true);
  const overall = combineRisk([wind, rain, snow]);

  return {
    wind,
    rain,
    snow,
    load_wind_override: {
      applied: override !== null,
      reason: override?.reason ?? null,
    },
    overall,
    score: RISK_SCORE[overall],
  };
}

/** Distance-weighted score. Unknown miles are left out unless given a score. */
export function averageScore(
  miles: Record<RiskLevel, number>,
  unknownScore: number | null = null,
): number | null {
  let total = 0;
  let weighted = 0;
  for (const level of RISK_LEVELS) {
    const score = level === "unknown" ? unknownScore : RISK_SCORE[level];
    if (score === null) continue;
    total += miles[level];
    weighted += score * miles[level];
  }
  return total > 0 ? weighted / total : null;
}
