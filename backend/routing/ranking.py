from . import risk

# Ranking order. Unknown miles count as severe, so missing data never makes a route look better.
CRITERIA = [
    "fewest severe-risk miles",
    "fewest high-risk miles",
    "lowest average risk",
    "shortest travel time",
]


def recommend(routes):
    """Set recommendation_status on each route; return (recommended id, recommendation)."""
    if not routes:
        return None, {
            "outcome": "no_routes",
            "headline": "No drivable route was found for this trip.",
            "reasons": ["Check the origin and destination."],
        }

    usable = sorted((r for r in routes if not has_no_travel(r)), key=rank)
    for route in routes:
        route["recommendation_status"] = "alternative" if route in usable else "not_advised"
    if not usable:
        return None, {
            "outcome": "all_routes_no_travel",
            "headline": "Do not depart as planned. Every route crosses No-Travel conditions.",
            "reasons": [
                f"{title(r)}: {miles(r)['no_travel']:.0f} mi at No-Travel level." for r in routes
            ],
        }

    best = usable[0]
    best["recommendation_status"] = "recommended"
    outcome, headline = describe(best)
    return best["id"], {
        "outcome": outcome,
        "headline": f"{title(best)} {headline}",
        "reasons": explain(best, routes, usable),
    }


def miles(route):
    return route["risk_summary"]["miles_by_level"]


def title(route):
    return f"Route {route['label']} ({route['name']})"


def has_no_travel(route):
    # Miles are rounded, so a very short segment can show as 0.
    return miles(route)["no_travel"] > 0 or any(
        s["risk_at_eta"] == "no_travel" for s in route["segments"]
    )


def rank(route):
    m = miles(route)
    return (
        round(m["severe"] + m["unknown"], 1),
        m["high"],
        risk.average_score(m, unknown_score=risk.SCORES["severe"]) or 0,
        route["duration_min"],
    )


def describe(best):
    m = miles(best)
    crossed = " and ".join(level for level in ("high", "severe") if m[level] > 0)
    if not best["forecast_coverage"]["is_complete"] or m["unknown"] > 0:
        headline = (
            "is a provisional choice. Missing forecast data prevents a full safety assessment."
        )
        if crossed:
            headline += f" It also crosses {crossed} conditions."
        return "incomplete_coverage", headline
    if crossed:
        return "best_available", f"is the best available, but still crosses {crossed} conditions."
    return (
        "meets_criteria",
        "meets the safety criteria: no high, severe or No-Travel segments.",
    )


def explain(best, routes, usable):
    reasons = [f"{deciding_reason(usable, routes)}: {exposure_text(best)}."]
    if len(usable) > 1 and any(miles(r)["unknown"] > 0 for r in usable):
        reasons.append("Unknown miles are ranked as severe, because the weather there is not known.")
    for route in routes:
        if route is best:
            continue
        if route not in usable:
            reasons.append(
                f"{title(route)} is excluded: {miles(route)['no_travel']:.0f} mi at No-Travel level."
            )
            continue
        gap = route["duration_min"] - best["duration_min"]
        pace = f"{abs(gap)} min {'slower' if gap > 0 else 'faster'}" if gap else "equally fast"
        reasons.append(f"{title(route)} is {pace}, with {exposure_text(route)}.")
    coverage = best["forecast_coverage"]
    missing = coverage["checkpoints_total"] - coverage["checkpoints_with_data"]
    if missing:
        reasons.append(
            f"Forecast data is incomplete at {missing} of {coverage['checkpoints_total']} "
            "checkpoints on this route."
        )
    return reasons


def deciding_reason(usable, routes):
    """The first criterion that separates the best route from the runner-up."""
    if len(routes) == 1:
        return "Only route found"
    if len(usable) == 1:
        return "Only route without No-Travel exposure"
    for name, a, b in zip(CRITERIA, rank(usable[0]), rank(usable[1])):
        if a != b:
            return f"Chosen for {name}"
    return "Equal to the next route on every criterion"


def exposure_text(route):
    m = miles(route)
    text = f"{m['severe']:.0f} mi severe, {m['high']:.0f} mi high, {m['unknown']:.0f} mi unknown"
    average = risk.average_score(m)
    return text if average is None else f"{text}, average risk {average:.3f}"
