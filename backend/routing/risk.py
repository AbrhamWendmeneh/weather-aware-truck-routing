"""Weather risk rules. The only place that decides a risk level."""

LEVELS = ["low", "moderate", "high", "severe", "no_travel"]
ALL_LEVELS = [*LEVELS, "unknown"]
SCORES = {level: i for i, level in enumerate(LEVELS, 1)}

# Loads above these make strong wind more severe.
NO_TRAVEL_LOAD_LB = 30_000
SEVERE_LOAD_LB = 40_000


def wind_level(mph):
    if mph is None:
        return "unknown"
    if mph < 25:
        return "low"
    if mph < 35:
        return "moderate"
    if mph < 45:
        return "high"
    if mph < 55:
        return "severe"
    return "no_travel"


def rain_level(inches_per_hour):
    if inches_per_hour is None:
        return "unknown"
    if inches_per_hour < 0.10:
        return "low"
    if inches_per_hour < 0.25:
        return "moderate"
    if inches_per_hour < 0.50:
        return "high"
    if inches_per_hour <= 1.00:
        return "severe"
    return "no_travel"


def snow_level(inches_per_hour):
    if inches_per_hour is None:
        return "unknown"
    if inches_per_hour < 0.5:
        return "low"
    if inches_per_hour < 1.0:
        return "moderate"
    if inches_per_hour < 2.0:
        return "high"
    if inches_per_hour <= 3.0:
        return "severe"
    return "no_travel"


def load_override(mph, load_weight_lb):
    """(wind level, reason) when the load raises wind risk, otherwise None."""
    if mph is None:
        return None
    if 45 <= mph < 55 and load_weight_lb > NO_TRAVEL_LOAD_LB:
        return "no_travel", f"Wind of 45 mph or more with a load over {NO_TRAVEL_LOAD_LB:,} lb."
    if 35 <= mph < 45 and load_weight_lb > SEVERE_LOAD_LB:
        return "severe", f"Wind of 35 mph or more with a load over {SEVERE_LOAD_LB:,} lb."
    return None


def worst(levels):
    """Worst known level. With a reading missing, anything below high is unknown."""
    rank = max((LEVELS.index(level) for level in levels if level in LEVELS), default=-1)
    if "unknown" in levels and rank < LEVELS.index("high"):
        return "unknown"
    return LEVELS[rank]


def classify(weather, load_weight_lb):
    mph = weather["wind_speed_mph"]
    override = load_override(mph, load_weight_lb)
    wind, reason = override or (wind_level(mph), None)
    rain = rain_level(weather["rain_in_per_hr"])
    snow = snow_level(weather["snow_in_per_hr"])
    overall = worst([wind, rain, snow])
    return {
        "wind": wind,
        "rain": rain,
        "snow": snow,
        "load_wind_override": {"applied": override is not None, "reason": reason},
        "overall": overall,
        "score": SCORES.get(overall),
    }


def average_score(miles_by_level, unknown_score=None):
    """Distance-weighted score. Unknown miles are left out unless given a score."""
    scores = {**SCORES, "unknown": unknown_score}
    scored = [(scores[level], miles) for level, miles in miles_by_level.items() if scores[level]]
    total = sum(miles for _, miles in scored)
    return sum(score * miles for score, miles in scored) / total if total else None
