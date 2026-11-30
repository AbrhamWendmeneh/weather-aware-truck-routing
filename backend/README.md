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

## Known limitations

- Routing uses a car profile: truck height, weight, hazmat and restricted roads are ignored.
- OSRM's public server is for light use, with no uptime guarantee.
- Open-Meteo's free tier is non-commercial: 600 calls a minute, 5,000 an hour, 10,000 a day, and each
  location counts. Long trips at 10-mile sampling can exceed that; those checkpoints come back as
  unknown. Wind is sustained speed at 10 m, not gusts.
- Set `DEBUG=false` and `SECRET_KEY`, and run behind a WSGI server (`config.wsgi`) with a request
  timeout above 180 seconds. The API has no authentication.
- Without `CACHE_URL`, the cache is per process and cleared on restart: run one worker, or OSRM
  spacing, route memory and rate limits apply to each worker separately. For several workers,
  `pip install redis` and set `CACHE_URL`.
- Rate limits are per client IP. Set `NUM_PROXIES` behind a reverse proxy. Counts are not atomic, so
  simultaneous requests can slip slightly past a limit.
