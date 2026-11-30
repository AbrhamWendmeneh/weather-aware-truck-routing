from django.test import SimpleTestCase

from routing.ranking import recommend
from routing.risk import (
    ALL_LEVELS,
    average_score,
    classify,
    rain_level,
    snow_level,
    wind_level,
    worst,
)

LOW, MODERATE, HIGH, SEVERE, NO_TRAVEL = "low", "moderate", "high", "severe", "no_travel"


def weather(wind=5, rain=0, snow=0):
    return {"wind_speed_mph": wind, "rain_in_per_hr": rain, "snow_in_per_hr": snow}


def route(label, duration=60, complete=True, **miles):
    return {
        "id": label,
        "label": label,
        "name": label,
        "duration_min": duration,
        "segments": [],
        "risk_summary": {"miles_by_level": {**dict.fromkeys(ALL_LEVELS, 0), **miles}},
        "forecast_coverage": {
            "checkpoints_total": 4,
            "checkpoints_with_data": 4 if complete else 2,
            "is_complete": complete,
        },
    }


class ThresholdTests(SimpleTestCase):
    def check(self, level, cases):
        for value, expected in cases:
            with self.subTest(value=value):
                self.assertEqual(level(value), expected)

    def test_wind(self):
        self.check(
            wind_level,
            [
                (0, LOW), (24.9, LOW), (25, MODERATE), (25.1, MODERATE),
                (34.9, MODERATE), (35, HIGH), (35.1, HIGH),
                (44.9, HIGH), (45, SEVERE), (45.1, SEVERE),
                (54.9, SEVERE), (55, NO_TRAVEL), (55.1, NO_TRAVEL), (120, NO_TRAVEL),
                (None, "unknown"),
            ],
        )  # fmt: skip

    def test_rain(self):
        self.check(
            rain_level,
            [
                (0, LOW), (0.099, LOW), (0.10, MODERATE), (0.101, MODERATE),
                (0.249, MODERATE), (0.25, HIGH), (0.251, HIGH),
                (0.499, HIGH), (0.50, SEVERE), (0.501, SEVERE),
                (0.999, SEVERE), (1.00, SEVERE), (1.001, NO_TRAVEL), (5, NO_TRAVEL),
                (None, "unknown"),
            ],
        )  # fmt: skip

    def test_snow(self):
        self.check(
            snow_level,
            [
                (0, LOW), (0.499, LOW), (0.5, MODERATE), (0.501, MODERATE),
                (0.999, MODERATE), (1.0, HIGH), (1.001, HIGH),
                (1.999, HIGH), (2.0, SEVERE), (2.001, SEVERE),
                (2.999, SEVERE), (3.0, SEVERE), (3.001, NO_TRAVEL), (9, NO_TRAVEL),
                (None, "unknown"),
            ],
        )  # fmt: skip


class LoadTests(SimpleTestCase):
    def test_every_wind_and_load_boundary(self):
        cases = [
            # wind, load, level, override applied
            (34.9, 40_001, MODERATE, False),
            (35, 40_000, HIGH, False),
            (35, 40_000.01, SEVERE, True),
            (35, 40_001, SEVERE, True),
            (35, 30_001, HIGH, False),
            (44.9, 39_999, HIGH, False),
            (44.9, 40_000, HIGH, False),
            (44.9, 40_001, SEVERE, True),
            (45, 29_999, SEVERE, False),
            (45, 30_000, SEVERE, False),
            (45, 30_000.01, NO_TRAVEL, True),
            (45, 30_001, NO_TRAVEL, True),
            (45, 40_001, NO_TRAVEL, True),
            (54.9, 30_000, SEVERE, False),
            (54.9, 30_001, NO_TRAVEL, True),
            (55, 1, NO_TRAVEL, False),
            (55, 80_000, NO_TRAVEL, False),
            (20, 80_000, LOW, False),
        ]
        for wind, load, level, applied in cases:
            with self.subTest(wind=wind, load=load):
                result = classify(weather(wind=wind), load)
                self.assertEqual((result["wind"], result["overall"]), (level, level))
                self.assertEqual(result["load_wind_override"]["applied"], applied)
                self.assertEqual(result["load_wind_override"]["reason"] is not None, applied)

    def test_load_does_not_change_rain_or_snow(self):
        result = classify(weather(wind=50, rain=0.1, snow=0.5), 80_000)
        self.assertEqual((result["rain"], result["snow"]), (MODERATE, MODERATE))

    def test_unknown_wind_is_not_overridden(self):
        result = classify(weather(wind=None), 80_000)
        self.assertEqual((result["wind"], result["overall"]), ("unknown", "unknown"))


class CombinedTests(SimpleTestCase):
    def test_each_measurement_is_independent_and_the_worst_wins(self):
        cases = [
            (weather(26, 0.3, 2.5), (MODERATE, HIGH, SEVERE), SEVERE, 4),
            (weather(46, 0.1, 0), (SEVERE, MODERATE, LOW), SEVERE, 4),
            (weather(5, 1.01, 0), (LOW, NO_TRAVEL, LOW), NO_TRAVEL, 5),
            (weather(5, 0, 3.01), (LOW, LOW, NO_TRAVEL), NO_TRAVEL, 5),
            (weather(36, 0, 0.7), (HIGH, LOW, MODERATE), HIGH, 3),
            (weather(), (LOW, LOW, LOW), LOW, 1),
        ]
        for reading, levels, overall, score in cases:
            with self.subTest(reading=reading):
                r = classify(reading, 10_000)
                self.assertEqual((r["wind"], r["rain"], r["snow"]), levels)
                self.assertEqual((r["overall"], r["score"]), (overall, score))

    def test_missing_reading_is_never_safe(self):
        self.assertEqual(worst([LOW, "unknown"]), "unknown")
        self.assertEqual(worst([MODERATE, "unknown"]), "unknown")
        self.assertEqual(worst([HIGH, "unknown"]), HIGH)
        self.assertEqual(worst(["unknown"]), "unknown")
        self.assertIsNone(classify(weather(snow=None), 40_000)["score"])
        self.assertEqual(classify(weather(wind=60, snow=None), 1)["overall"], NO_TRAVEL)


class AverageTests(SimpleTestCase):
    def test_is_weighted_by_distance(self):
        self.assertEqual(average_score({LOW: 90, SEVERE: 10}), 1.3)

    def test_unknown_miles_are_left_out_not_counted_as_low(self):
        self.assertEqual(average_score({HIGH: 10, "unknown": 90}), 3)
        self.assertIsNone(average_score({LOW: 0, "unknown": 90}))
        self.assertEqual(average_score({HIGH: 10, "unknown": 10}, unknown_score=4), 3.5)


class RankingTests(SimpleTestCase):
    def outcome(self, *routes):
        chosen, recommendation = recommend(list(routes))
        return chosen, recommendation["outcome"]

    def best(self, *routes):
        return self.outcome(*routes)[0]

    def test_outcomes(self):
        self.assertEqual(self.outcome(route("A", low=10)), ("A", "meets_criteria"))
        self.assertEqual(self.outcome(route("A", high=10)), ("A", "best_available"))
        self.assertEqual(self.outcome(route("A", complete=False)), ("A", "incomplete_coverage"))
        self.assertEqual(self.outcome(route("A", no_travel=1)), (None, "all_routes_no_travel"))
        self.assertEqual(self.outcome(), (None, "no_routes"))

    def test_severe_miles_come_first(self):
        a = route("A", duration=500, severe=9, high=200, moderate=50)
        b = route("B", duration=100, severe=10, low=249)
        self.assertEqual(self.best(b, a), "A")

    def test_then_high_miles(self):
        a = route("A", duration=500, severe=5, high=9, moderate=300)
        b = route("B", duration=100, severe=5, high=10, low=300)
        self.assertEqual(self.best(b, a), "A")

    def test_then_average_risk(self):
        a = route("A", duration=500, high=10, low=100)
        b = route("B", duration=100, high=10, low=50, moderate=50)
        self.assertEqual(self.best(b, a), "A")

    def test_then_travel_time(self):
        self.assertEqual(self.best(route("A", duration=90, low=9), route("B", low=9)), "B")

    def test_explains_which_criterion_decided(self):
        cases = {
            "fewest severe-risk miles": (route("A", low=9), route("B", severe=9)),
            "fewest high-risk miles": (route("A", low=9), route("B", high=9)),
            "lowest average risk": (route("A", low=9), route("B", moderate=9)),
            "shortest travel time": (route("A", low=9), route("B", duration=61, low=9)),
            "Only route without No-Travel": (route("A", low=9), route("B", no_travel=9)),
            "Only route found": (route("A", low=9),),
        }
        for text, routes in cases.items():
            with self.subTest(text):
                _, recommendation = recommend(list(routes))
                self.assertIn(text, recommendation["reasons"][0])

    def test_no_travel_is_excluded_even_if_otherwise_clear(self):
        a, b = route("A", no_travel=1), route("B", duration=90, severe=50)
        self.assertEqual(self.outcome(a, b), ("B", "best_available"))
        self.assertEqual(a["recommendation_status"], "not_advised")

    def test_no_travel_segment_too_short_to_round_up_still_counts(self):
        a = route("A")
        a["segments"] = [{"risk_at_eta": NO_TRAVEL}]
        self.assertEqual(self.outcome(a), (None, "all_routes_no_travel"))

    def test_unknown_miles_rank_as_severe(self):
        self.assertEqual(self.best(route("A", unknown=50), route("B", high=50)), "B")
        self.assertEqual(self.best(route("A", unknown=51), route("B", severe=50)), "B")

    def test_incomplete_choice_says_so_and_names_known_hazards(self):
        _, r = recommend([route("A", complete=False, severe=5, unknown=20)])
        self.assertIn("provisional", r["headline"])
        self.assertIn("severe", r["headline"])
        self.assertTrue(any("incomplete at 2 of 4" in reason for reason in r["reasons"]))
