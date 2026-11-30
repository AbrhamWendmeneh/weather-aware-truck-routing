import type { Position } from "@/services/api/types";
import { round } from "./weatherField";

const EARTH_RADIUS_MI = 3958.8;

function haversineMi(a: Position, b: Position): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.sqrt(h));
}

/** A polyline measured in road miles, scaled so its total matches the corridor distance. */
export class MeasuredLine {
  private readonly points: Position[];
  private readonly miles: number[];

  constructor(points: Position[], totalMi: number) {
    const raw = [0];
    for (let i = 1; i < points.length; i++) {
      raw.push(raw[i - 1]! + haversineMi(points[i - 1]!, points[i]!));
    }
    const length = raw.at(-1) ?? 0;
    if (length <= 0) throw new Error("Corridor geometry is empty");
    this.points = points;
    this.miles = raw.map((m) => (m * totalMi) / length);
  }

  at(mile: number): Position {
    const found = this.miles.findIndex((m) => m >= mile);
    const i = found === -1 ? this.points.length - 1 : Math.max(1, found);
    const start = this.miles[i - 1]!;
    const end = this.miles[i]!;
    const t = end === start ? 0 : Math.min(1, (mile - start) / (end - start));
    const a = this.points[i - 1]!;
    const b = this.points[i]!;
    return [round(a[0] + (b[0] - a[0]) * t, 4), round(a[1] + (b[1] - a[1]) * t, 4)];
  }

  slice(from: number, to: number): Position[] {
    const inner = this.points.filter((_, i) => this.miles[i]! > from && this.miles[i]! < to);
    return [this.at(from), ...inner, this.at(to)];
  }
}
