import type { RouteAlternative } from "@/services/api/types";
import { formatMiles } from "@/utils/format";
import { RISK_DISPLAY_ORDER, RISK_LABEL, RISK_SWATCH } from "@/utils/risk";

export function RiskMileageBar({ route }: { route: RouteAlternative }) {
  const miles = route.risk_summary.miles_by_level;
  const present = RISK_DISPLAY_ORDER.filter((r) => miles[r] > 0);
  const label = present.map((r) => `${RISK_LABEL[r]} ${formatMiles(miles[r], 1)}`).join(", ");
  return (
    <div
      role="img"
      aria-label={`Miles by risk: ${label}`}
      className="flex h-2 gap-px overflow-hidden rounded-xs"
    >
      {present.map((r) => (
        <span key={r} className={RISK_SWATCH[r]} style={{ flexGrow: miles[r], flexBasis: 0 }} />
      ))}
    </div>
  );
}
