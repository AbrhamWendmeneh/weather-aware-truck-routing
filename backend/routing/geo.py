from math import asin, cos, hypot, radians, sin, sqrt

EARTH_RADIUS_MI = 3958.8


def miles_between(a, b):
    dlat = radians(b[1] - a[1])
    dlon = radians(b[0] - a[0])
    h = sin(dlat / 2) ** 2 + cos(radians(a[1])) * cos(radians(b[1])) * sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_MI * asin(sqrt(h))


def decode_polyline(text):
    """Decode a precision-5 polyline into [lon, lat] points."""
    points, index, lat, lon = [], 0, 0, 0
    while index < len(text):
        deltas = []
        for _ in range(2):
            shift = result = 0
            while True:
                byte = ord(text[index]) - 63
                index += 1
                result |= (byte & 0x1F) << shift
                shift += 5
                if byte < 0x20:
                    break
            deltas.append(~(result >> 1) if result & 1 else result >> 1)
        lat += deltas[0]
        lon += deltas[1]
        points.append([round(lon / 1e5, 5), round(lat / 1e5, 5)])
    return points


def simplify(points, tolerance):
    """Douglas-Peucker, tolerance in degrees."""
    if len(points) < 3:
        return points
    keep = {0, len(points) - 1}
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        ax, ay = points[first]
        dx, dy = points[last][0] - ax, points[last][1] - ay
        length = dx * dx + dy * dy or 1
        worst, worst_at = 0, None
        for i in range(first + 1, last):
            px, py = points[i][0] - ax, points[i][1] - ay
            t = max(0, min(1, (px * dx + py * dy) / length))
            distance = hypot(px - t * dx, py - t * dy)
            if distance > worst:
                worst, worst_at = distance, i
        if worst > tolerance:
            keep.add(worst_at)
            stack += [(first, worst_at), (worst_at, last)]
    return [points[i] for i in sorted(keep)]


def mile_marks(points, total_miles):
    """Distance along the line at each point, scaled so the last equals total_miles."""
    marks = [0.0]
    for a, b in zip(points, points[1:]):
        marks.append(marks[-1] + miles_between(a, b))
    scale = total_miles / marks[-1] if marks[-1] else 0
    return [m * scale for m in marks]


def point_at(points, marks, mile):
    for i in range(1, len(points)):
        if marks[i] >= mile:
            span = marks[i] - marks[i - 1]
            t = (mile - marks[i - 1]) / span if span else 0
            return [round(a + (b - a) * t, 5) for a, b in zip(points[i - 1], points[i])]
    return points[-1]


def line_between(points, marks, start, end):
    inner = [p for p, m in zip(points, marks) if start < m < end]
    return [point_at(points, marks, start), *inner, point_at(points, marks, end)]
