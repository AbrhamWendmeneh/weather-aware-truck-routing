from django.http import JsonResponse
from rest_framework.exceptions import APIException, Throttled, ValidationError
from rest_framework.views import exception_handler as drf_exception_handler


class ProviderError(APIException):
    status_code = 503
    default_code = "provider_unavailable"


def first_messages(errors):
    """Flatten nested serializer errors to {"origin.coordinates": ["..."]}."""
    flat = {}
    for field, value in errors.items():
        if isinstance(value, dict):
            for key, messages in first_messages(value).items():
                flat[f"{field}.{key}"] = messages
        else:
            flat[str(field)] = [str(m) for m in (value if isinstance(value, list) else [value])]
    return flat


def exception_handler(exc, context):
    response = drf_exception_handler(exc, context)
    if response is None:
        return None
    if isinstance(exc, ValidationError) and isinstance(exc.detail, dict):
        error = {
            "code": "validation_error",
            "message": "Some trip details need attention.",
            "details": first_messages(exc.detail),
        }
    elif isinstance(exc, Throttled):
        wait = max(1, round(exc.wait or 1))
        error = {
            "code": "throttled",
            "message": f"Too many requests. Try again in {wait} seconds.",
        }
    else:
        error = {
            "code": getattr(exc, "default_code", "error"),
            "message": str(getattr(exc, "detail", exc)),
        }
    response.data = {"error": error}
    return response


def not_found(request, exception=None):
    return JsonResponse({"error": {"code": "not_found", "message": "Not found."}}, status=404)


def server_error(request):
    error = {"code": "server_error", "message": "The analysis could not be completed."}
    return JsonResponse({"error": error}, status=500)
