import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from unittest.mock import Mock, patch

import requests
from django.core.cache import cache, caches
from django.test import SimpleTestCase, override_settings

from routing import geo, open_meteo, osrm
from routing.errors import ProviderError


def found(lat, duration=100):
    points = [[-105.0, 40.0], [-106.0, lat], [-107.0, lat], [-108.0, 40.0]]
    return {"name": "X", "via": "X", "distance_mi": 160, "duration_min": duration, "points": points}


class OsrmTests(SimpleTestCase):
    ends = ([-105.0, 40.0], [-108.0, 40.0])
    plan = {"origin": {"coordinates": ends[0]}, "destination": {"coordinates": ends[1]}}

    def setUp(self):
        cache.clear()
        caches["routes"].clear()
        spacing = patch("routing.osrm.REQUEST_SPACING_S", 0)
        spacing.start()
        self.addCleanup(spacing.stop)

    def find(self, direct, *through):
        """`through` holds the result for each via offset, in order."""
        answers = dict(enumerate(through))

        def respond(points, alternatives=0):
            if len(points) == 2:
                return direct
            vias = [osrm.via_point(*self.ends, o) for o in osrm.VIA_OFFSETS]
            answer = answers.get(vias.index(points[1]), [])
            if isinstance(answer, Exception):
                raise answer
            return answer

        with patch("routing.osrm.request_routes", side_effect=respond) as request:
            return osrm.find_routes(self.plan), request

    def test_fills_up_to_three_distinct_routes(self):
        routes, _ = self.find([found(40)], [found(41, 130)], [found(39, 120)])
        self.assertEqual([r["duration_min"] for r in routes], [100, 120, 130])

    def test_drops_duplicates_and_long_detours(self):
        routes, _ = self.find([found(40)], [found(40.001)], [found(42, 151)], [], [])
        self.assertEqual(len(routes), 1)

    def test_failed_alternative_does_not_fail_the_trip(self):
        routes, _ = self.find([found(40)], ProviderError(), [found(39)], ProviderError(), [])
        self.assertEqual(len(routes), 2)

    def test_repeat_trip_uses_remembered_routes(self):
        first, _ = self.find([found(40)], [found(41)], [found(39)])
        second, request = self.find([])
        self.assertEqual(second, first)
        request.assert_not_called()

    def test_result_with_a_failed_request_is_not_remembered(self):
        self.find([found(40)], ProviderError())
        _, request = self.find([found(40)])
        request.assert_called()

    def test_undrivable_result_is_not_remembered(self):
        self.find([])
        _, request = self.find([found(40)])
        request.assert_called()

    def test_failed_trip_is_not_remembered(self):
        with (
            patch("routing.osrm.request_routes", side_effect=ProviderError()),
            self.assertRaises(ProviderError),
        ):
            osrm.find_routes(self.plan)
        routes, _ = self.find([found(40)])
        self.assertEqual(len(routes), 1)

    def test_cache_key_covers_what_changes_the_routes(self):
        a, b = self.ends
        key = osrm.cache_key(a, b)
        self.assertEqual(key, osrm.cache_key(list(a), list(b)))
        self.assertNotEqual(key, osrm.cache_key(b, a))
        self.assertNotEqual(key, osrm.cache_key(a, [b[0], b[1] + 0.00001]))
        with override_settings(OSRM_URL="http://other"):
            self.assertNotEqual(key, osrm.cache_key(a, b))
        for name in ("MAX_ROUTES", "VIA_OFFSETS", "MAX_DURATION_RATIO", "MAX_OVERLAP"):
            with self.subTest(name), patch(f"routing.osrm.{name}", 99):
                self.assertNotEqual(key, osrm.cache_key(a, b))

    def test_profile_does_not_claim_truck_routing(self):
        self.assertEqual(osrm.PROFILE["profile"], "car")
        self.assertFalse(osrm.PROFILE["truck_specific"])

    def test_waiting_for_a_turn_gives_up(self):
        with patch("routing.osrm.REQUEST_SPACING_S", 30), patch("routing.osrm.MAX_WAIT_S", 0.1):
            osrm.wait_for_slot()
            with self.assertRaises(ProviderError):
                osrm.wait_for_slot()

    def test_requests_are_spaced_across_threads(self):
        with patch("routing.osrm.REQUEST_SPACING_S", 0.05):
            osrm.wait_for_slot()
            started = time.monotonic()
            with ThreadPoolExecutor(3) as pool:
                list(pool.map(lambda _: osrm.wait_for_slot(), range(3)))
        self.assertGreaterEqual(time.monotonic() - started, 0.12)

    def test_undrivable_trip_stops_after_one_request(self):
        routes, request = self.find([])
        self.assertEqual((routes, request.call_count), ([], 1))

    def request(self, data):
        with patch("requests.get", return_value=Mock(json=lambda: data)):
            return osrm.request_routes(self.ends)

    def test_endpoint_far_from_any_road_is_undrivable(self):
        far = {"code": "Ok", "routes": [], "waypoints": [{"distance": 5}, {"distance": 90_000}]}
        self.assertEqual(self.request(far), [])
        self.assertEqual(self.request({"code": "NoRoute"}), [])

    def test_bad_responses_are_provider_errors(self):
        for data in ({"code": "TooBig"}, {}, {"code": "Ok"}, [], None):
            with self.subTest(data=data), self.assertRaises(ProviderError):
                self.request(data)
        with patch("requests.get", side_effect=requests.Timeout), self.assertRaises(ProviderError):
            osrm.request_routes(self.ends)

    def test_main_roads_skip_minor_streets(self):
        steps = [
            {"ref": "I 80; US 30", "distance": 5},
            {"name": "Main St", "distance": 0.5},
            {"ref": "I 25", "distance": 9},
        ]
        route = {"distance": 14.5, "legs": [{"steps": steps}]}
        self.assertEqual(osrm.main_roads(route), ["I 25", "I 80"])


class WeatherTests(SimpleTestCase):
    start = datetime(2030, 1, 1, tzinfo=timezone.utc)

    def setUp(self):
        t0 = int(self.start.timestamp())
        self.hourly = {
            "time": [t0, t0 + 3600, t0 + 7200],
            "wind_speed_10m": [10, 20, 30],
            "rain": [0, 0.1, None],
            "showers": [0, 0.05, 0],
            "snowfall": [0, 1, 2],
        }

    def at(self, minutes):
        return open_meteo.weather_at(self.hourly, self.start + timedelta(minutes=minutes))

    def test_picks_the_right_hour(self):
        self.assertEqual(
            self.at(20), {"wind_speed_mph": 10, "rain_in_per_hr": 0.15, "snow_in_per_hr": 1}
        )
        self.assertEqual(self.at(40)["wind_speed_mph"], 20)

    def test_on_the_hour_uses_the_hour_ahead_not_the_one_just_finished(self):
        at = self.at(60)
        self.assertEqual((at["wind_speed_mph"], at["snow_in_per_hr"]), (20, 2))

    def test_readings_are_not_rounded_across_a_limit(self):
        self.hourly["wind_speed_10m"] = [34.6] * 3
        self.hourly["rain"] = [0.096] * 3
        self.hourly["showers"] = [0.003] * 3
        self.hourly["snowfall"] = [0.499] * 3
        self.assertEqual(
            self.at(20),
            {"wind_speed_mph": 34.6, "rain_in_per_hr": 0.099, "snow_in_per_hr": 0.499},
        )

    def test_rain_sum_has_no_float_noise(self):
        self.hourly["rain"], self.hourly["showers"] = [0.07] * 3, [0.03] * 3
        self.assertEqual(self.at(20)["rain_in_per_hr"], 0.1)

    def test_time_before_or_after_the_forecast_is_unavailable(self):
        for minutes in (-120, 151, 6000):
            with self.subTest(minutes):
                self.assertEqual(set(self.at(minutes).values()), {None})

    def test_missing_values_stay_null(self):
        self.assertIsNone(self.at(90)["rain_in_per_hr"])
        self.assertEqual(set(self.at(600).values()), {None})
        self.assertEqual(set(open_meteo.weather_at(None, self.start).values()), {None})

    def fetch(self, count, *responses):
        now = datetime.now(timezone.utc)
        points = [(float(i), 40.0) for i in range(count)]
        with patch("routing.open_meteo.request_hourly", side_effect=responses):
            return open_meteo.fetch_hourly(points, now, now + timedelta(days=2))

    def test_partial_failure_keeps_the_rest(self):
        with self.assertLogs("routing.open_meteo", "WARNING"):
            result = self.fetch(150, [{"time": []}] * 100, requests.Timeout())
        self.assertEqual(result[:100], [{"time": []}] * 100)
        self.assertEqual(result[100:], [None] * 50)

    def test_total_failure_is_a_provider_error(self):
        with self.assertLogs("routing.open_meteo", "WARNING"), self.assertRaises(ProviderError):
            self.fetch(10, requests.Timeout())

    def place(self, **changes):
        return {
            "hourly_units": {**open_meteo.UNITS, **changes},
            "hourly": {"time": [0], **{key: [0] for key in open_meteo.UNITS}},
        }

    def test_unexpected_units_or_lengths_are_rejected(self):
        open_meteo.check_hourly(self.place())
        bad_lengths = self.place()
        bad_lengths["hourly"]["rain"] = []
        for place in (
            self.place(wind_speed_10m="km/h"),
            self.place(rain="mm"),
            self.place(snowfall="cm"),
            bad_lengths,
        ):
            with self.subTest(place=place), self.assertRaises(ValueError):
                open_meteo.check_hourly(place)

    def test_request_asks_for_mph_and_inches(self):
        with patch("requests.get", return_value=Mock(json=self.place)) as get:
            day = datetime.now(timezone.utc).date()
            open_meteo.request_hourly([(-105.0, 40.0)], day, day)
        params = get.call_args.kwargs["params"]
        self.assertEqual(params["wind_speed_unit"], "mph")
        self.assertEqual(params["precipitation_unit"], "inch")
        self.assertNotIn("current", params)

    def test_days_are_utc_whatever_the_offset(self):
        west = timezone(timedelta(hours=-7))
        start = datetime.now(west).replace(hour=20, minute=0) + timedelta(days=1)
        with patch("routing.open_meteo.request_hourly", return_value=[{}]) as request:
            open_meteo.fetch_hourly([(1.0, 1.0)], start, start + timedelta(hours=49))
        _, first, last = request.call_args.args
        self.assertEqual(first, start.date() + timedelta(days=1))
        self.assertEqual(last, (start + timedelta(hours=49)).astimezone(timezone.utc).date())

    def test_request_stops_at_the_forecast_limit(self):
        start = open_meteo.forecast_end() - timedelta(hours=5)
        with patch("routing.open_meteo.request_hourly", return_value=[{}]) as request:
            open_meteo.fetch_hourly([(1.0, 1.0)], start, start + timedelta(hours=49))
        self.assertEqual(request.call_args.args[2], open_meteo.forecast_end().date())

    def test_departure_beyond_the_forecast_makes_no_request(self):
        far = datetime.now(timezone.utc) + timedelta(days=60)
        with patch("requests.get") as get:
            self.assertEqual(open_meteo.fetch_hourly([(1.0, 1.0)], far, far), [None])
        get.assert_not_called()


class GeoTests(SimpleTestCase):
    def test_decodes_the_documented_polyline(self):
        self.assertEqual(
            geo.decode_polyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@"),
            [[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]],
        )

    def test_simplify_keeps_corners_only(self):
        line = [[0, 0], [1, 0.0001], [2, 0], [2, 1], [2, 2]]
        self.assertEqual(geo.simplify(line, 0.001), [[0, 0], [2, 0], [2, 2]])

    def test_checkpoints_are_interpolated_along_the_line(self):
        points = [[0, 0], [1, 0], [1, 1]]
        marks = geo.mile_marks(points, 100)
        self.assertEqual(geo.point_at(points, marks, 0), [0, 0])
        self.assertEqual(geo.point_at(points, marks, 25)[1], 0)
        self.assertAlmostEqual(geo.point_at(points, marks, 25)[0], 0.5, places=3)
        self.assertEqual(geo.point_at(points, marks, 75)[0], 1)
        self.assertAlmostEqual(geo.point_at(points, marks, 75)[1], 0.5, places=3)
        self.assertEqual(geo.point_at(points, marks, 100), [1, 1])

    def test_segment_line_follows_the_road(self):
        points = [[0, 0], [1, 0], [1, 1]]
        line = geo.line_between(points, geo.mile_marks(points, 100), 25, 75)
        self.assertEqual(line[1], [1, 0])
        self.assertEqual(len(line), 3)

    def test_marks_match_the_total(self):
        self.assertAlmostEqual(geo.mile_marks([[0, 0], [1, 0], [2, 0]], 100)[1], 50, places=3)
