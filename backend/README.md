# Weather-Aware Truck Routing: backend

Django REST API for the frontend. It finds routes with OSRM, samples Open-Meteo forecasts along them,
classifies the risk and ranks the routes. No database.

- `GET /api/v1/locations/`: location search
- `POST /api/v1/route-analyses/`: analyze a trip

The risk limits are in `routing/risk.py` and the ranking is in `routing/ranking.py`.

## Run

Requires Python 3.12+.

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1        # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env            # macOS/Linux: cp
python manage.py runserver 8001
```

Tests, no network needed: `python manage.py test`

## Connect the frontend

In `frontend/.env`:

```
VITE_USE_MOCK_API=false
VITE_API_BASE_URL=http://localhost:8001
VITE_API_TIMEOUT_MS=180000
```

Restart `npm run dev`. An analysis makes up to five routing requests. With the public servers it has taken from 3 to
104 seconds in testing, depending on trip length and how busy OSRM is.

## Deploy to Vercel

The API and the frontend are two Vercel projects made from this repository. Create this one first.

1. **Add New > Project**, import the repository and set **Root Directory** to `backend`. Vercel detects
   Django and reads `vercel.json` and `.python-version`.
2. Add `SECRET_KEY` *before* the first deploy; the build fails without it.
3. Deploy, then open `https://<backend>/api/v1/locations/?q=denver`. It should return JSON.
4. Deploy the frontend (see `frontend/README.md`), put its URL in `CORS_ALLOWED_ORIGINS` and redeploy
   this project. Changed variables only apply to new deployments.

| Variable               | Value                                                                    |
| ---------------------- | ------------------------------------------------------------------------ |
| `SECRET_KEY`           | Required. `python -c "import secrets; print(secrets.token_urlsafe(50))"` |
| `CORS_ALLOWED_ORIGINS` | Required. Frontend origin, e.g. `https://app.vercel.app`, no final slash |
| `ALLOWED_HOSTS`        | Custom domains only; Vercel's own hosts are added automatically          |
| `CACHE_URL`            | Recommended. `rediss://` URL of a Redis database, e.g. Upstash           |

Leave the others unset: debug is always off on Vercel and `NUM_PROXIES` defaults to 1 there.

Open-Meteo's free tier is limited by IP address. If other Vercel customers share the outgoing address,
it can return 429 (checkpoints become unknown) sooner than it does locally.

## Known limitations

- Routing uses a car profile: truck height, weight, hazmat and restricted roads are ignored.
- OSRM's public server is for light use, with no uptime guarantee.
- Open-Meteo's free tier is non-commercial: 600 calls a minute, 5,000 an hour, 10,000 a day, and each
  location counts. Long trips at 10-mile sampling can exceed that; those checkpoints come back as
  unknown. Wind is sustained speed at 10 m, not gusts.
- Outside Vercel, set `DEBUG=false`, `SECRET_KEY`, `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`, and run
  behind a WSGI server (`config.wsgi`) with a request timeout above 180 seconds.
- The API has no authentication.
- Without `CACHE_URL`, the cache is per process and cleared on restart: run one worker, or OSRM
  spacing, route memory and rate limits apply to each worker separately. For several workers, or
  on Vercel, set `CACHE_URL` to a Redis URL.
- Rate limits are per client IP. Set `NUM_PROXIES` behind a reverse proxy. Counts are not atomic, so
  simultaneous requests can slip slightly past a limit.
