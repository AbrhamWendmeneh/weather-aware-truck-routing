from rest_framework.decorators import api_view, throttle_classes
from rest_framework.response import Response

from . import open_meteo
from .analysis import analyze
from .serializers import RoutePlanSerializer
from .throttles import AnalysisThrottle, LocationThrottle


@api_view(["GET"])
@throttle_classes([LocationThrottle])
def locations(request):
    query = request.query_params.get("q", "").strip()
    # Open-Meteo needs at least two characters.
    return Response(open_meteo.search(query[:100]) if len(query) >= 2 else [])


@api_view(["POST"])
@throttle_classes([AnalysisThrottle])
def route_analyses(request):
    serializer = RoutePlanSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    return Response(analyze(serializer.validated_data), status=201)
