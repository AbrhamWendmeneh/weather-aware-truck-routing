import time
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from math import cos, radians

import requests
from django.conf import settings
from django.core.cache import cache, caches

from .errors import ProviderError
from .geo import decode_polyline, miles_between, simplify

# The public server and its data are built for cars. Do not change this unless the server behind
# OSRM_URL really applies truck restrictions.
PROFILE = {
    "provider": "OSRM",
    "profile": "car",
    "truck_specific": False,
    "limitations": [
        "Truck height, weight, length, hazmat and restricted roads are not considered.",
        "Travel times are car estimates without live traffic.",
    ],
}

MAX_ROUTES = 3
MAX_SNAP_M = 20_000
MAX_DURATION_RATIO = 1.5
MAX_OVERLAP = 0.7
SAME_ROAD_MI = 2
METERS_PER_MILE = 1609.344
SIMPLIFY_DEGREES = 0.0015
# Sideways offset of via points, as a fraction of the trip length.
VIA_OFFSETS = [0.2, -0.2, 0, 0.1]
# The public server allows one request per second.
REQUEST_SPACING_S = 1
MAIN_ROAD_SHARE = 0.05
ROUTE_CACHE_S = 60 * 60
# Give up if this many seconds pass without a turn to call the server.
MAX_WAIT_S = 60
SLOT_POLL_S = 0.05


def find_routes(plan):
    """Up to three distinct routes, fastest first. Empty if the trip is not drivable."""
    origin, destination = plan["origin"]["coordinates"], plan["destination"]["coordinates"]
    key = cache_key(origin, destination)
    routes = caches["routes"].get(key)
    if routes is None:
        routes, complete = search_routes(origin, destination)
        if routes and complete:
            caches["routes"].set(key, routes, ROUTE_CACHE_S)
    return routes


def cache_key(origin, destination):
    """Everything that affects the routes. Load and departure do not, with a car profile."""
    parts = [
        *(settings.OSRM_URL, PROFILE["profile"], origin, destination),
        *(MAX_ROUTES, VIA_OFFSETS, MAX_DURATION_RATIO, MAX_OVERLAP, SAME_ROAD_MI),
        *(MAX_SNAP_M, SIMPLIFY_DEGREES, MAIN_ROAD_SHARE),
    ]
    return "osrm:" + sha256(repr(parts).encode()).hexdigest()


def search_routes(origin, destination):
    """Routes, and whether every request succeeded."""
    complete = True
    routes = request_routes([origin, destination], alternatives=MAX_ROUTES)
    if not routes:
        return [], complete
    kept = [routes[0]]
    for route in routes[1:]:
        if is_distinct(route, kept):
            kept.append(route)
    if len(kept) < MAX_ROUTES:
        for found in alternative_routes(origin, destination):
            if found is None:
                complete = False
                continue
            for route in found:
                if is_distinct(route, kept):
                    kept.append(route)
    return sorted(kept[:MAX_ROUTES], key=lambda r: r["duration_min"]), complete


def alternative_routes(origin, destination):
    """Routes through points beside the direct line, per point. None if a request failed."""
    paths = [[origin, via_point(origin, destination, o), destination] for o in VIA_OFFSETS]

    def fetch(path):
        try:
            return request_routes(path)
        except ProviderError:
            return None

    with ThreadPoolExecutor(len(paths)) as pool:
        return list(pool.map(fetch, paths))


def wait_for_slot():
    """Space out requests from everything that shares the cache.

    add() is atomic and the entry expires after the spacing. With the in-memory cache this covers
    one process; with Redis it covers all of them.
    """
    deadline = time.monotonic() + MAX_WAIT_S
    while not cache.add("osrm-slot", 1, REQUEST_SPACING_S):
        if time.monotonic() > deadline:
            raise ProviderError("The routing service is busy. Try again shortly.")
        time.sleep(SLOT_POLL_S)


def request_routes(points, alternatives=0):
    path = ";".join(f"{lon},{lat}" for lon, lat in points)
    params = {
        "overview": "full",
        "geometries": "polyline",
        "steps": "true",
        "continue_straight": "true",
        "alternatives": alternatives or "false",
    }
    wait_for_slot()
    try:
        response = requests.get(
            f"{settings.OSRM_URL}/route/v1/driving/{path}",
            params=params,
            timeout=settings.PROVIDER_TIMEOUT_S,
        )
        data = response.json()
        if data["code"] in ("NoRoute", "NoSegment"):
            return []
        if data["code"] != "Ok":
            raise ProviderError("The routing provider returned an error. Try again shortly.")
        ends = [data["waypoints"][0], data["waypoints"][-1]]
        if any(w["distance"] > MAX_SNAP_M for w in ends):
            return []
        return [parse_route(r) for r in data["routes"]]
    except (requests.RequestException, ValueError, KeyError, IndexError, TypeError) as exc:
        raise ProviderError("The routing provider is unavailable. Try again shortly.") from exc


def parse_route(route):
    roads = main_roads(route)
    return {
        "name": " / ".join(roads[:2]) or "Local roads",
        "via": ", ".join(roads[:5]) or "local roads",
        "distance_mi": round(route["distance"] / METERS_PER_MILE, 1),
        "duration_min": round(route["duration"] / 60),
        "points": simplify(decode_polyline(route["geometry"]), SIMPLIFY_DEGREES),
    }


def main_roads(route):
    """Roads that make up a real share of the trip, longest first."""
    miles = {}
    for leg in route["legs"]:
        for step in leg["steps"]:
            road = (step.get("ref") or step.get("name") or "").split(";")[0].strip()
            if road:
                miles[road] = miles.get(road, 0) + step["distance"]
    minimum = route["distance"] * MAIN_ROAD_SHARE
    main = [road for road in miles if miles[road] >= minimum]
    return sorted(main, key=miles.get, reverse=True)


def via_point(origin, destination, offset):
    dx, dy = destination[0] - origin[0], destination[1] - origin[1]
    mid = [(origin[0] + destination[0]) / 2, (origin[1] + destination[1]) / 2]
    # A degree of longitude is shorter than one of latitude; correct so the offset is square.
    k = cos(radians(mid[1]))
    return [round(mid[0] - dy * offset / k, 5), round(mid[1] + dx * k * offset, 5)]


def is_distinct(route, kept):
    if not route["points"] or route["duration_min"] > kept[0]["duration_min"] * MAX_DURATION_RATIO:
        return False
    return all(overlap(route, other) < MAX_OVERLAP for other in kept)


def overlap(route, other):
    """Share of the route's length that runs close to the other route."""
    other_points = densify(other["points"])
    samples = densify(route["points"])
    near = sum(
        any(
            abs(p[1] - q[1]) < 0.03 and miles_between(p, q) < SAME_ROAD_MI for q in other_points
        )
        for p in samples
    )
    return near / len(samples)


def densify(points, step_mi=2):
    result = [points[0]]
    for a, b in zip(points, points[1:]):
        pieces = int(miles_between(a, b) / step_mi) + 1
        result += [
            [a[0] + (b[0] - a[0]) * i / pieces, a[1] + (b[1] - a[1]) * i / pieces]
            for i in range(1, pieces + 1)
        ]
    return result
