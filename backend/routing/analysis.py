from datetime import datetime, timedelta
from uuid import uuid4

from django.utils import timezone

from . import geo, open_meteo, risk
from .providers import routing
from .ranking import recommend

HORIZON_H = 48
STEP_H = 3


def analyze(plan):
    departure = plan["departure_at"]
    drafts = [draft_route(route, plan) for route in routing.find_routes(plan)]

    # Nearby checkpoints share one weather lookup (two decimals is about a kilometer).
    spots = sorted({weather_spot(stop) for draft in drafts for stop in draft["stops"]})
    last_arrival = max((s["eta"] for d in drafts for s in d["stops"]), default=departure)
    end = max(departure + timedelta(hours=HORIZON_H), last_arrival) + timedelta(hours=1)
    hourly = dict(zip(spots, open_meteo.fetch_hourly(spots, departure, end))) if spots else {}

    routes = [build_route(draft, "ABC"[i], plan, hourly) for i, draft in enumerate(drafts)]
    recommended_id, recommendation = recommend(routes)
    forecast_end = open_meteo.forecast_end()
    if late := beyond_forecast(routes, forecast_end):
        recommendation["reasons"].append(late)
    return {
        "id": str(uuid4()),
        "request": {**plan, "departure_at": departure.isoformat()},
        "routes": routes,
        "recommended_route_id": recommended_id,
        "recommendation": recommendation,
        "forecast_coverage": coverage([c for r in routes for c in r["checkpoints"]]),
        "metadata": {
            "data_source": "live",
            "weather_provider": "Weather data by Open-Meteo.com",
            "forecast_issued_at": None,
            "forecast_available_until": forecast_end.isoformat(),
            "forecast_horizon_hours": HORIZON_H,
            "forecast_step_hours": STEP_H,
            "generated_at": timezone.now().isoformat(),
            "routing": routing.PROFILE,
        },
    }


def beyond_forecast(routes, forecast_end):
    checkpoints = [c for r in routes for c in r["checkpoints"]]
    late = sum(datetime.fromisoformat(c["eta"]) > forecast_end for c in checkpoints)
    if not late:
        return None
    return (
        f"No forecast exists after {forecast_end:%b} {forecast_end.day}, {forecast_end:%H:%M} UTC. "
        f"{late} of {len(checkpoints)} checkpoints across all routes are reached later."
    )


def draft_route(route, plan):
    """Place the checkpoints, before any weather is known."""
    total = route["distance_mi"]
    marks = geo.mile_marks(route["points"], total)
    interval = plan["sampling_interval_mi"]
    stops = []
    for mile in checkpoint_miles(total, interval):
        share = mile / total if total else 0
        stops.append(
            {
                "mile": mile,
                "coordinates": geo.point_at(route["points"], marks, mile),
                "eta": plan["departure_at"] + timedelta(minutes=route["duration_min"] * share),
            }
        )
    return {**route, "marks": marks, "stops": stops}


def checkpoint_miles(total, interval):
    miles = [0.0]
    # Skip a checkpoint that would land almost on the destination.
    while miles[-1] + interval < total - interval * 0.1:
        miles.append(miles[-1] + interval)
    return [*miles, total]


def weather_spot(stop):
    return tuple(round(v, 2) for v in stop["coordinates"])


def build_route(draft, label, plan, hourly):
    route_id = f"route-{label.lower()}"
    checkpoints = [
        build_checkpoint(f"{route_id}-cp{i:02}", i, stop, plan, hourly.get(weather_spot(stop)))
        for i, stop in enumerate(draft["stops"], 1)
    ]
    segments = [
        build_segment(f"{route_id}-seg{i:02}", draft, start, end)
        for i, (start, end) in enumerate(zip(checkpoints, checkpoints[1:]), 1)
    ]
    by_level = dict.fromkeys(risk.ALL_LEVELS, 0)
    for segment in segments:
        level = segment["risk_at_eta"]
        by_level[level] = round(by_level[level] + segment["length_mi"], 1)
    average = risk.average_score(by_level)
    return {
        "id": route_id,
        "label": label,
        "name": draft["name"],
        "via": draft["via"],
        "geometry": {"type": "LineString", "coordinates": draft["points"]},
        "distance_mi": draft["distance_mi"],
        "duration_min": draft["duration_min"],
        "eta": draft["stops"][-1]["eta"].isoformat(),
        "risk_summary": {
            "miles_by_level": by_level,
            "average_score": None if average is None else round(average, 2),
        },
        "forecast_coverage": coverage(checkpoints),
        "recommendation_status": "alternative",
        "checkpoints": checkpoints,
        "segments": segments,
    }


def build_checkpoint(checkpoint_id, sequence, stop, plan, hourly):
    departure = plan["departure_at"]

    def forecast(moment):
        weather = open_meteo.weather_at(hourly, moment)
        return {
            "offset_hours": round((moment - departure).total_seconds() / 3600, 2),
            "valid_at": moment.isoformat(),
            "weather": weather,
            "risk": risk.classify(weather, plan["load_weight_lb"]),
        }

    return {
        "id": checkpoint_id,
        "sequence": sequence,
        "coordinates": stop["coordinates"],
        "distance_from_origin_mi": round(stop["mile"], 1),
        "eta": stop["eta"].isoformat(),
        "at_eta": forecast(stop["eta"]),
        "forecast_timeline": [
            forecast(departure + timedelta(hours=h)) for h in range(0, HORIZON_H + 1, STEP_H)
        ],
    }


def build_segment(segment_id, draft, start, end):
    from_mile, to_mile = start["distance_from_origin_mi"], end["distance_from_origin_mi"]
    line = geo.line_between(draft["points"], draft["marks"], from_mile, to_mile)
    return {
        "id": segment_id,
        "start_checkpoint_id": start["id"],
        "end_checkpoint_id": end["id"],
        "length_mi": round(to_mile - from_mile, 1),
        "geometry": {"type": "LineString", "coordinates": line},
        "risk_at_eta": risk.worst(
            [start["at_eta"]["risk"]["overall"], end["at_eta"]["risk"]["overall"]]
        ),
        "forecast_timeline": [
            {
                "offset_hours": a["offset_hours"],
                "risk": risk.worst([a["risk"]["overall"], b["risk"]["overall"]]),
            }
            for a, b in zip(start["forecast_timeline"], end["forecast_timeline"])
        ],
    }


def coverage(checkpoints):
    total = len(checkpoints)
    complete = sum(None not in c["at_eta"]["weather"].values() for c in checkpoints)
    return {
        "checkpoints_total": total,
        "checkpoints_with_data": complete,
        "percent": complete * 100 // total if total else 0,
        "is_complete": total > 0 and complete == total,
    }
