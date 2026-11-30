"""Chooses the routing provider.

A provider is a module with:
- PROFILE: what it can and cannot do, returned to the client as metadata.routing.
- find_routes(plan): up to three routes, fastest first, each a dict with name, via, distance_mi,
  duration_min and points ([lon, lat]). Empty if the trip is not drivable.
"""

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

from . import osrm

PROVIDERS = {"osrm": osrm}

if settings.ROUTING_PROVIDER not in PROVIDERS:
    raise ImproperlyConfigured(f"ROUTING_PROVIDER must be one of: {', '.join(PROVIDERS)}.")

routing = PROVIDERS[settings.ROUTING_PROVIDER]
