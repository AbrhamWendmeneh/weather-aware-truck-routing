import { CloudRain, Snowflake, Wind } from "lucide-react";
import { RiskBadge } from "@/components/common/Risk";
import type { CheckpointForecast } from "@/services/api/types";
import { formatMeasurement } from "@/utils/format";

export function WeatherRows({ forecast }: { forecast: CheckpointForecast | null }) {
  const weather = forecast?.weather;
  const risk = forecast?.risk;
  const rows = [
    {
      icon: Wind,
      label: "Wind speed",
      value: formatMeasurement(weather?.wind_speed_mph ?? null, "mph", 1),
      risk: risk?.wind ?? "unknown",
    },
    {
      icon: CloudRain,
      label: "Rain intensity",
      value: formatMeasurement(weather?.rain_in_per_hr ?? null, "in/hr", 3),
      risk: risk?.rain ?? "unknown",
    },
    {
      icon: Snowflake,
      label: "Snow intensity",
      value: formatMeasurement(weather?.snow_in_per_hr ?? null, "in/hr", 3),
      risk: risk?.snow ?? "unknown",
    },
  ] as const;

  return (
    <ul className="divide-y divide-line">
      {rows.map(({ icon: Icon, label, value, risk: level }) => (
        <li key={label} className="flex items-center gap-3 py-2">
          <Icon size={18} className="shrink-0 text-ink-muted" aria-hidden />
          <div className="flex-1">
            <p className="text-[0.8125rem] text-ink-muted">{label}</p>
            <p className="font-semibold tabular-nums">{value}</p>
          </div>
          <RiskBadge risk={level} />
        </li>
      ))}
    </ul>
  );
}
