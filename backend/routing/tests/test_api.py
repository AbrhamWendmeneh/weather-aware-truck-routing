import json
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import Mock, patch

import requests
from django.core.cache import cache, caches
from django.test import SimpleTestCase
from django.utils import timezone

from routing import open_meteo, osrm
from routing.errors import ProviderError
from routing.throttles import AnalysisThrottle, LocationThrottle

# The sample the frontend tests run against.
SAMPLE = Path(__file__).parents[3] / "frontend/src/test/backendAnalysis.json"

POINTS = [[-105.0, 40.0], [-106.0, 40.0]]
ROUTE = {
    "name": "I 70",
    "via": "I 70",
    "distance_mi": 60.0,
    "duration_min": 60,
    "points": POINTS,
}


def plan(**changes):
    return {
        "origin": {"id": "a", "label": "A", "coordinates": POINTS[0]},
        "destination": {"id": "b", "label": "B", "coordinates": POINTS[1]},
        "departure_at": (timezone.now() + timedelta(days=1)).isoformat(),
        "load_weight_lb": 42000,
        "sampling_interval_mi": 25,
        **changes,
    }


def hourly(wind=5, rain=0, showers=0, snow=0):
    start = int(timezone.now().timestamp()) // 86400 * 86400
    times = [start + h * 3600 for h in range(24 * 8)]
    return {
        "time": times,
        "wind_speed_10m": [wind] * len(times),
        "rain": [rain] * len(times),
        "showers": [showers] * len(times),
        "snowfall": [snow] * len(times),
    }


def same_shape(a, b, path="analysis"):
    """Paths where two JSON values differ in keys or type. null matches anything."""
    if a is None or b is None:
        return []
    if isinstance(a, dict) and isinstance(b, dict):
        if a.keys() != b.keys():
            return [f"{path}: {sorted(a.keys() ^ b.keys())}"]
        return [problem for k in a for problem in same_shape(a[k], b[k], f"{path}.{k}")]
    if isinstance(a, list) and isinstance(b, list):
        return same_shape(a[0], b[0], f"{path}[]") if a and b else []
    kinds = [float if type(v) in (int, float) else type(v) for v in (a, b)]
    return [] if kinds[0] == kinds[1] else [f"{path}: {kinds}"]


class Base(SimpleTestCase):
    def setUp(self):
        cache.clear()
        caches["routes"].clear()

    def post(self, body):
        return self.client.post(
            "/api/v1/route-analyses/", body, content_type="application/json"
        )

    def analyze(self, weather, routes=None, **changes):
        with (
            patch("routing.osrm.find_routes", return_value=[ROUTE] if routes is None else routes),
            patch(
                "routing.open_meteo.fetch_hourly",
                side_effect=lambda points, *_: [weather for _ in points],
            ),
        ):
            return self.post(plan(**changes))


class ApiTests(Base):
    def test_response_is_consistent(self):
        response = self.analyze(hourly())
        self.assertEqual(response.status_code, 201)
        data = response.json()
        route = data["routes"][0]
        self.assertEqual(
            [c["distance_from_origin_mi"] for c in route["checkpoints"]], [0, 25, 50, 60]
        )
        self.assertEqual(len(route["segments"]), 3)
        self.assertEqual(sum(route["risk_summary"]["miles_by_level"].values()), 60)
        offsets = [f["offset_hours"] for f in route["checkpoints"][0]["forecast_timeline"]]
        self.assertEqual(offsets, list(range(0, 49, 3)))
        for a, b in zip(route["segments"], route["segments"][1:]):
            self.assertEqual(a["geometry"]["coordinates"][-1], b["geometry"]["coordinates"][0])
        self.assertEqual(data["recommendation"]["outcome"], "meets_criteria")
        self.assertEqual(data["recommended_route_id"], "route-a")

    def test_missing_weather_is_null_and_unknown(self):
        data = self.analyze(None).json()
        at_eta = data["routes"][0]["checkpoints"][0]["at_eta"]
        self.assertEqual(set(at_eta["weather"].values()), {None})
        self.assertEqual(at_eta["risk"]["overall"], "unknown")
        self.assertEqual(data["recommendation"]["outcome"], "incomplete_coverage")
        self.assertEqual(data["forecast_coverage"]["percent"], 0)

    def test_all_routes_no_travel(self):
        data = self.analyze(hourly(wind=60)).json()
        self.assertEqual(data["recommendation"]["outcome"], "all_routes_no_travel")
        self.assertIsNone(data["recommended_route_id"])

    def test_load_changes_risk(self):
        for load, level, applied in ((40000, "high", False), (40001, "severe", True)):
            data = self.analyze(hourly(wind=36), load_weight_lb=load).json()
            risk = data["routes"][0]["checkpoints"][0]["at_eta"]["risk"]
            self.assertEqual((risk["wind"], risk["load_wind_override"]["applied"]), (level, applied))

    def test_heavy_load_can_make_every_route_no_travel(self):
        data = self.analyze(hourly(wind=46), load_weight_lb=30001).json()
        self.assertEqual(data["recommendation"]["outcome"], "all_routes_no_travel")
        data = self.analyze(hourly(wind=46), load_weight_lb=30000).json()
        self.assertEqual(data["recommendation"]["outcome"], "best_available")

    def test_matches_the_sample_the_frontend_is_tested_with(self):
        sample = json.loads(SAMPLE.read_text(encoding="utf-8"))
        self.assertEqual(same_shape(self.analyze(hourly()).json(), sample), [])

    def test_metadata_says_routing_is_not_truck_specific(self):
        routing = self.analyze(hourly()).json()["metadata"]["routing"]
        self.assertEqual(routing, osrm.PROFILE)
        self.assertFalse(routing["truck_specific"])

    def test_no_routes(self):
        data = self.analyze(hourly(), routes=[]).json()
        self.assertEqual(data["routes"], [])
        self.assertEqual(data["recommendation"]["outcome"], "no_routes")

    def test_validation_errors_name_the_field(self):
        cases = {
            "load_weight_lb": [0, -1, "abc", "NaN", None],
            "sampling_interval_mi": [15],
            "departure_at": ["2020-01-01T00:00:00Z", "2099-01-01T00:00:00", "2099-13-01", "soon"],
            "destination": [plan()["origin"]],
        }
        for field, values in cases.items():
            for value in values:
                with self.subTest(field=field, value=value):
                    cache.clear()
                    response = self.post(plan(**{field: value}))
                    self.assertEqual(response.status_code, 400)
                    error = response.json()["error"]
                    self.assertEqual(error["code"], "validation_error")
                    self.assertIn(field, error["details"])

    def test_nested_validation_error(self):
        bad = {"id": "a", "label": "A", "coordinates": [40, 120]}
        details = self.post(plan(origin=bad)).json()["error"]["details"]
        self.assertTrue(next(iter(details)).startswith("origin.coordinates"))

    def test_malformed_json_and_unknown_path(self):
        self.assertEqual(self.post("{").json()["error"]["code"], "parse_error")
        self.assertEqual(self.client.get("/nope/").json()["error"]["code"], "not_found")

    def test_provider_failure(self):
        with patch("routing.osrm.find_routes", side_effect=ProviderError("Down.")):
            response = self.post(plan())
        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.json(), {"error": {"code": "provider_unavailable", "message": "Down."}}
        )

    def test_analyses_are_rate_limited_even_with_a_faked_address(self):
        with patch.object(AnalysisThrottle, "THROTTLE_RATES", {"analyses": "2/min"}):
            for _ in range(2):
                self.assertEqual(self.post({}).status_code, 400)
            response = self.client.post(
                "/api/v1/route-analyses/",
                {},
                content_type="application/json",
                headers={"x-forwarded-for": "1.2.3.4"},
            )
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.json()["error"]["code"], "throttled")
        self.assertRegex(response.json()["error"]["message"], r"Try again in \d+ seconds")
        self.assertIn("Retry-After", response)

    def test_locations_have_their_own_limit(self):
        with patch.object(LocationThrottle, "THROTTLE_RATES", {"locations": "1/min"}):
            url = "/api/v1/locations/?q=d"
            self.assertEqual(self.client.get(url).status_code, 200)
            self.assertEqual(self.client.get(url).status_code, 429)
            self.assertEqual(self.post({}).status_code, 400)

    def test_locations(self):
        result = {"id": 1, "name": "Denver", "admin1": "Colorado", "longitude": -105, "latitude": 40}
        with patch("requests.get", return_value=Mock(json=lambda: {"results": [result]})):
            data = self.client.get("/api/v1/locations/?q=den").json()
        self.assertEqual(
            data, [{"id": "geo-1", "label": "Denver, Colorado", "coordinates": [-105, 40]}]
        )

    def test_short_search_makes_no_request(self):
        with patch("requests.get") as get:
            self.assertEqual(self.client.get("/api/v1/locations/?q=d").json(), [])
        get.assert_not_called()

    def test_location_provider_failure(self):
        with patch("requests.get", side_effect=requests.ConnectionError):
            self.assertEqual(self.client.get("/api/v1/locations/?q=den").status_code, 503)


class TimingTests(Base):
    """A 60 mile, 60 minute trip: checkpoints at 0, 25, 50 and 60 minutes."""

    departure = (timezone.now() + timedelta(days=1)).replace(
        hour=12, minute=45, second=0, microsecond=0
    )

    def run_trip(self, weather, **changes):
        data = self.analyze(weather, departure_at=self.departure.isoformat(), **changes).json()
        return data["routes"][0], data

    def ramp(self):
        """Wind equal to the hours since 12:00 UTC on the departure day."""
        weather = hourly()
        noon = self.departure.replace(minute=0).timestamp()
        weather["wind_speed_10m"] = [(t - noon) / 3600 for t in weather["time"]]
        return weather

    def test_arrival_times(self):
        route, _ = self.run_trip(hourly())
        minutes = [
            (datetime.fromisoformat(c["eta"]) - self.departure).total_seconds() / 60
            for c in route["checkpoints"]
        ]
        self.assertEqual(minutes, [0, 25, 50, 60])
        self.assertEqual(route["eta"], route["checkpoints"][-1]["eta"])

    def test_weather_is_for_arrival_at_each_checkpoint(self):
        # Arrivals at 12:45, 13:10, 13:35 and 13:45.
        route, _ = self.run_trip(self.ramp())
        winds = [c["at_eta"]["weather"]["wind_speed_mph"] for c in route["checkpoints"]]
        self.assertEqual(winds, [1, 1, 2, 2])

    def test_slider_is_hours_from_departure_at_every_checkpoint(self):
        route, _ = self.run_trip(self.ramp())
        for checkpoint in route["checkpoints"]:
            winds = [f["weather"]["wind_speed_mph"] for f in checkpoint["forecast_timeline"]]
            self.assertEqual(winds, [1 + h for h in range(0, 49, 3)])
            first = checkpoint["forecast_timeline"][0]["valid_at"]
            self.assertEqual(datetime.fromisoformat(first), self.departure)

    def test_risk_miles_and_average_use_segment_length(self):
        weather = hourly()
        # Only the hour from 13:00 to 14:00 has heavy snow, so only the first checkpoint is clear.
        snow_hour = self.departure.replace(hour=14, minute=0).timestamp()
        weather["snowfall"] = [1.5 if t == snow_hour else 0 for t in weather["time"]]
        route, _ = self.run_trip(weather)
        self.assertEqual(
            [c["at_eta"]["risk"]["overall"] for c in route["checkpoints"]],
            ["low", "high", "high", "high"],
        )
        self.assertEqual(route["risk_summary"]["miles_by_level"]["high"], 60)
        self.assertEqual(route["risk_summary"]["average_score"], 3)

    def test_average_is_weighted_by_segment_miles(self):
        weather = hourly()
        snow_hour = self.departure.replace(hour=14, minute=0).timestamp()
        weather["snowfall"] = [1.5 if t == snow_hour else 0 for t in weather["time"]]
        later = self.departure.replace(hour=12, minute=20)
        # Arrivals at 12:20, 12:45, 13:10 and 13:20: segments of 25 low, 25 high, 10 high.
        data = self.analyze(weather, departure_at=later.isoformat()).json()
        summary = data["routes"][0]["risk_summary"]
        self.assertEqual((summary["miles_by_level"]["low"], summary["miles_by_level"]["high"]), (25, 35))
        self.assertEqual(summary["average_score"], round((25 * 1 + 35 * 3) / 60, 2))

    def test_unknown_stretch_is_not_low(self):
        calls = iter(range(100))
        with (
            patch("routing.osrm.find_routes", return_value=[ROUTE]),
            patch(
                "routing.open_meteo.fetch_hourly",
                side_effect=lambda points, *_: [
                    None if next(calls) == 1 else hourly() for _ in points
                ],
            ),
        ):
            data = self.post(plan()).json()
        miles = data["routes"][0]["risk_summary"]["miles_by_level"]
        self.assertGreater(miles["unknown"], 0)
        self.assertEqual(miles["low"] + miles["unknown"], 60)
        self.assertEqual(data["recommendation"]["outcome"], "incomplete_coverage")

    def test_arrival_past_the_forecast_is_explained(self):
        late = open_meteo.forecast_end() + timedelta(days=3)
        data = self.analyze(None, departure_at=late.isoformat()).json()
        self.assertTrue(any("No forecast exists after" in r for r in data["recommendation"]["reasons"]))
        self.assertEqual(
            datetime.fromisoformat(data["metadata"]["forecast_available_until"]),
            open_meteo.forecast_end(),
        )

    def test_weather_is_never_cached(self):
        with (
            patch("routing.osrm.search_routes", return_value=([ROUTE], True)) as search,
            patch(
                "routing.open_meteo.fetch_hourly",
                side_effect=lambda points, *_: [hourly() for _ in points],
            ) as fetch,
        ):
            self.post(plan())
            self.post(plan(load_weight_lb=1000))
        self.assertEqual((search.call_count, fetch.call_count), (1, 2))
