import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_list(name, default):
    return [v.strip() for v in os.getenv(name, default).split(",") if v.strip()]


# Vercel sets VERCEL=1 at build and at run time. Debug mode is never allowed there.
ON_VERCEL = bool(os.getenv("VERCEL"))
DEBUG = os.getenv("DEBUG", "false").lower() == "true" and not ON_VERCEL
SECRET_KEY = os.getenv("SECRET_KEY") or ("dev-only" if DEBUG else "")
if not SECRET_KEY:
    raise ImproperlyConfigured("Set SECRET_KEY, or DEBUG=true for local development.")
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1" if DEBUG else "")
# Hosts Vercel assigns to this project. Custom domains go in ALLOWED_HOSTS.
VERCEL_HOSTS = ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL")
ALLOWED_HOSTS += [os.environ[name] for name in VERCEL_HOSTS if os.getenv(name)]
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", "http://localhost:5173" if DEBUG else "")
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https") if ON_VERCEL else None

INSTALLED_APPS = ["corsheaders", "rest_framework", "routing"]
MIDDLEWARE = [
    # Also keeps long trips (over 6 MB as plain JSON) below Vercel's 4.5 MB response limit.
    "django.middleware.gzip.GZipMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]
ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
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
    # Vercel is one proxy and overwrites that header.
    "NUM_PROXIES": int(os.getenv("NUM_PROXIES") or ("1" if ON_VERCEL else "0")),
    "EXCEPTION_HANDLER": "routing.errors.exception_handler",
}

ROUTING_PROVIDER = os.getenv("ROUTING_PROVIDER", "osrm")
OSRM_URL = os.getenv("OSRM_URL", "https://router.project-osrm.org")
WEATHER_URL = os.getenv("WEATHER_URL", "https://api.open-meteo.com/v1/forecast")
GEOCODING_URL = os.getenv("GEOCODING_URL", "https://geocoding-api.open-meteo.com/v1/search")
PROVIDER_TIMEOUT_S = float(os.getenv("PROVIDER_TIMEOUT_S", "30"))
