import type { RiskLevel } from "@/services/api/types";
import { RISK_BADGE, RISK_DISPLAY_ORDER, RISK_LABEL, RISK_SWATCH } from "@/utils/risk";

export function RiskSwatch({ risk }: { risk: RiskLevel }) {
  return (
    <span
      aria-hidden
      className={`inline-block size-2.5 shrink-0 rounded-xs ${RISK_SWATCH[risk]}`}
    />
  );
}

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[0.8125rem] font-medium whitespace-nowrap ${RISK_BADGE[risk]}`}
    >
      {RISK_LABEL[risk]}
    </span>
  );
}

export function RiskLegend() {
  return (
    <ul
      aria-label="Weather risk legend"
      className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-ink-muted"
    >
      {RISK_DISPLAY_ORDER.map((r) => (
        <li key={r} className="flex items-center gap-1.5">
          <RiskSwatch risk={r} />
          {RISK_LABEL[r]}
        </li>
      ))}
    </ul>
  );
}
