import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_list(name, default):
    return [v.strip() for v in os.getenv(name, default).split(",") if v.strip()]


DEBUG = os.getenv("DEBUG", "false").lower() == "true"
SECRET_KEY = os.getenv("SECRET_KEY") or ("dev-only" if DEBUG else "")
if not SECRET_KEY:
    raise ImproperlyConfigured("Set SECRET_KEY, or DEBUG=true for local development.")
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", "http://localhost:5173")

INSTALLED_APPS = ["corsheaders", "rest_framework", "routing"]
MIDDLEWARE = [
    "django.middleware.gzip.GZipMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]
ROOT_URLCONF = "config.urls"
DATABASES = {}
# "default" holds request counts and the OSRM turn, "routes" holds recent routes. Without CACHE_URL
# both live in this process only, so run a single worker. Weather is never cached.
CACHE_URL = os.getenv("CACHE_URL", "")
if CACHE_URL:
    REDIS = {"BACKEND": "django.core.cache.backends.redis.RedisCache", "LOCATION": CACHE_URL}
    CACHES = {"default": REDIS, "routes": {**REDIS, "KEY_PREFIX": "routes"}}
else:
    MEMORY = "django.core.cache.backends.locmem.LocMemCache"
    CACHES = {
        "default": {
            "BACKEND": MEMORY,
            "LOCATION": "default",
            "OPTIONS": {"MAX_ENTRIES": 10_000},
        },
        "routes": {"BACKEND": MEMORY, "LOCATION": "routes", "OPTIONS": {"MAX_ENTRIES": 200}},
    }
USE_TZ = True
TIME_ZONE = "UTC"

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": [],
    "UNAUTHENTICATED_USER": None,
    "DEFAULT_THROTTLE_RATES": {
        "locations": os.getenv("LOCATIONS_RATE", "60/min"),
        "analyses": os.getenv("ANALYSES_RATE", "10/min"),
    },
    # Proxies in front of the app. 0 ignores X-Forwarded-For, which clients can fake.
    "NUM_PROXIES": int(os.getenv("NUM_PROXIES", "0")),
    "EXCEPTION_HANDLER": "routing.errors.exception_handler",
}

ROUTING_PROVIDER = os.getenv("ROUTING_PROVIDER", "osrm")
OSRM_URL = os.getenv("OSRM_URL", "https://router.project-osrm.org")
WEATHER_URL = os.getenv("WEATHER_URL", "https://api.open-meteo.com/v1/forecast")
GEOCODING_URL = os.getenv("GEOCODING_URL", "https://geocoding-api.open-meteo.com/v1/search")
PROVIDER_TIMEOUT_S = float(os.getenv("PROVIDER_TIMEOUT_S", "30"))
