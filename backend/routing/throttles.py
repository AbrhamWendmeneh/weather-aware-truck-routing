from rest_framework.throttling import AnonRateThrottle


class LocationThrottle(AnonRateThrottle):
    scope = "locations"


class AnalysisThrottle(AnonRateThrottle):
    scope = "analyses"
