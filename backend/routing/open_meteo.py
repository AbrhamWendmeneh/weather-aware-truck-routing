import logging
from bisect import bisect_left, bisect_right
from datetime import UTC, datetime, time, timedelta

import requests
from django.conf import settings
from django.utils import timezone

from .errors import ProviderError

log = logging.getLogger(__name__)

LOCATIONS_PER_REQUEST = 100
FORECAST_DAYS = 16
HOUR_S = 3600
# What the API must report for the units requested. Anything else is treated as a failure.
UNITS = {"wind_speed_10m": "mp/h", "rain": "inch", "showers": "inch", "snowfall": "inch"}


def search(query):
    try:
        response = requests.get(
            settings.GEOCODING_URL,
            params={"name": query, "count": 8, "language": "en", "countryCode": "US"},
            timeout=settings.PROVIDER_TIMEOUT_S,
        )
        response.raise_for_status()
        results = response.json().get("results", [])
        return [
            {
                "id": f"geo-{r['id']}",
                "label": ", ".join(filter(None, [r["name"], r.get("admin1")])),
                "coordinates": [r["longitude"], r["latitude"]],
            }
            for r in results
        ]
    except (requests.RequestException, ValueError, KeyError) as exc:
        raise ProviderError("Location search is unavailable. Try again shortly.") from exc


def forecast_end():
    """Last hour the provider has a forecast for."""
    last_day = timezone.now().date() + timedelta(days=FORECAST_DAYS - 1)
    return datetime.combine(last_day, time(23), UTC)


def fetch_hourly(points, start, end):
    """Hourly forecast per point, or None for points whose request failed."""
    # Dates sent to the provider are UTC, whatever offset the request used.
    first_day, end_day = start.astimezone(UTC).date(), end.astimezone(UTC).date()
    last_day = forecast_end().date()
    if first_day > last_day:
        return [None] * len(points)

    result, failures = [], 0
    chunks = [
        points[i : i + LOCATIONS_PER_REQUEST] for i in range(0, len(points), LOCATIONS_PER_REQUEST)
    ]
    for chunk in chunks:
        try:
            result += request_hourly(chunk, first_day, min(end_day, last_day))
        except (requests.RequestException, ValueError, KeyError, TypeError) as exc:
            log.warning("Weather request failed: %s", exc)
            failures += 1
            result += [None] * len(chunk)
    if chunks and failures == len(chunks):
        raise ProviderError("The weather provider is unavailable. Try again shortly.")
    return result


def request_hourly(points, first_day, last_day):
    response = requests.get(
        settings.WEATHER_URL,
        params={
            "latitude": ",".join(str(p[1]) for p in points),
            "longitude": ",".join(str(p[0]) for p in points),
            "hourly": ",".join(UNITS),
            "wind_speed_unit": "mph",
            "precipitation_unit": "inch",
            "timeformat": "unixtime",
            "timezone": "GMT",
            "start_date": first_day.isoformat(),
            "end_date": last_day.isoformat(),
        },
        timeout=settings.PROVIDER_TIMEOUT_S,
    )
    response.raise_for_status()
    data = response.json()
    # One location comes back as an object, several as a list.
    places = data if isinstance(data, list) else [data]
    if len(places) != len(points):
        raise ValueError("unexpected number of locations")
    for place in places:
        check_hourly(place)
    return [place["hourly"] for place in places]


def check_hourly(place):
    for key, unit in UNITS.items():
        if place["hourly_units"][key] != unit:
            raise ValueError(f"{key} is in {place['hourly_units'][key]}, expected {unit}")
        if len(place["hourly"][key]) != len(place["hourly"]["time"]):
            raise ValueError(f"{key} does not cover every hour")


def weather_at(hourly, moment):
    """Wind at the nearest hour; rain and snow over the hour the moment falls in.

    Rain and snow are totals for one hour, so inches equal inches per hour. Values are not rounded:
    rounding could move a reading across a risk limit.
    """
    wind = rain = snow = None
    if hourly:
        seconds = moment.timestamp()
        wind = nearest_hour(hourly, "wind_speed_10m", seconds)
        rains = [containing_hour(hourly, key, seconds) for key in ("rain", "showers")]
        # Three decimals is the provider's precision; this only removes float noise from the sum.
        rain = None if None in rains else round(sum(rains), 3)
        snow = containing_hour(hourly, "snowfall", seconds)
    return {
        "wind_speed_mph": wind,
        "rain_in_per_hr": rain,
        "snow_in_per_hr": snow,
    }


def nearest_hour(hourly, key, seconds):
    times = hourly["time"]
    i = bisect_left(times, seconds - HOUR_S / 2)
    if i == len(times) or times[i] - seconds > HOUR_S / 2:
        return None
    return hourly[key][i]


def containing_hour(hourly, key, seconds):
    """Total for the hour under way. Open-Meteo stamps each total with the end of its hour."""
    times = hourly["time"]
    i = bisect_right(times, seconds)
    if i == len(times) or times[i] - seconds > HOUR_S:
        return None
    return hourly[key][i]
