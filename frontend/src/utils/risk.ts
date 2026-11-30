import type { RiskLevel } from "@/services/api/types";

/** Presentation-only mapping of backend risk levels. No classification logic lives here. */
export const RISK_LABEL: Record<RiskLevel, string> = {
  low: "Low",
  moderate: "Moderate",
  high: "High",
  severe: "Severe",
  no_travel: "No Travel",
  unknown: "Unknown",
};

export const RISK_SWATCH: Record<RiskLevel, string> = {
  low: "bg-risk-low",
  moderate: "bg-risk-moderate",
  high: "bg-risk-high",
  severe: "bg-risk-severe",
  no_travel: "bg-risk-no-travel",
  unknown: "bg-risk-unknown",
};

/** Text colors are chosen for at least 4.5:1 contrast on each background. */
export const RISK_BADGE: Record<RiskLevel, string> = {
  low: "bg-[#dcf0e4] text-[#155231]",
  moderate: "bg-[#fbefbd] text-[#5c4600]",
  high: "bg-[#fde0c6] text-[#7a3600]",
  severe: "bg-risk-severe text-white",
  no_travel: "bg-risk-no-travel text-white",
  unknown: "bg-[#e6eaed] text-[#3f4b56]",
};

/** CSS custom property behind each level, for renderers that need raw colors (the map). */
export const RISK_CSS_VAR: Record<RiskLevel, string> = {
  low: "--color-risk-low",
  moderate: "--color-risk-moderate",
  high: "--color-risk-high",
  severe: "--color-risk-severe",
  no_travel: "--color-risk-no-travel",
  unknown: "--color-risk-unknown",
};

export const RISK_DISPLAY_ORDER: readonly RiskLevel[] = [
  "low",
  "moderate",
  "high",
  "severe",
  "no_travel",
  "unknown",
];
