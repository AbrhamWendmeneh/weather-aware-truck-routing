/** Formatting helpers. Times are always shown in the browser's local time zone. */
const dateTime = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const dateTimeZone = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

/** Same as formatDateTime with the time zone spelled out, e.g. "MST". */
export function formatDateTimeZone(iso: string): string {
  return dateTimeZone.format(new Date(iso));
}

export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h === 0 ? `${m} min` : `${h} h ${String(m).padStart(2, "0")} min`;
}

export function formatMiles(mi: number, digits = 0): string {
  return `${mi.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits })} mi`;
}

export function formatPounds(lb: number): string {
  return `${lb.toLocaleString("en-US")} lb`;
}

/** null is "no reading" and must never be shown as zero. */
export function formatMeasurement(value: number | null, unit: string, digits = 0): string {
  return value === null ? "Unavailable" : `${value.toFixed(digits)} ${unit}`;
}

export function formatScore(score: number | null): string {
  return score === null ? "Unavailable" : `${score.toFixed(2)} of 5`;
}

export function formatCoordinates([lon, lat]: [number, number]): string {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? "E" : "W"}`;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Value for <input type="date"> in local time. */
export function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Value for <input type="time"> in local time. */
export function toTimeInput(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Combine date (YYYY-MM-DD) and time (HH:mm) entered in local time into ISO 8601 with offset. */
export function toLocalIsoWithOffset(date: string, time: string): string | null {
  const d = new Date(`${date}T${time}:00`);
  if (Number.isNaN(d.getTime())) return null;
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  const abs = Math.abs(off);
  return `${toDateInput(d)}T${toTimeInput(d)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}
