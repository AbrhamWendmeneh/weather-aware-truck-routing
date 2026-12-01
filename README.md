# Weather-Aware Truck Routing

Compares truck routes by the weather the truck will meet on the way, and recommends the safest one for
its load.

**Live app:** https://weather-aware-truck-routing-sbkx.vercel.app

Enter an origin, destination, departure time and load weight. The app:

1. Finds up to three distinct routes.
2. Places checkpoints every 10, 25 or 50 miles and estimates when the truck reaches each one.
3. Gets the wind, rain and snow forecast for that time and place.
4. Classifies the risk, ranks the routes and explains the recommendation.

The map colors each route by risk, either when the truck arrives or at a set time up to 48 hours after
departure.

## Stack

| Part     | Technology                                                                 |
| -------- | -------------------------------------------------------------------------- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, MapLibre GL                         |
| Backend  | Python, Django REST Framework, no database                                 |
| Data     | OSRM (routes), Open-Meteo (forecasts, place search), OpenFreeMap (basemap) |
| Hosting  | Vercel, one project each for the frontend and backend                      |

## Run locally

Requires Python 3.12+ and Node 22 (22.22 or newer).

Backend:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1        # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env            # macOS/Linux: cp
python manage.py runserver 8001
```

Frontend, in a second terminal:

```powershell
cd frontend
npm install
copy .env.example .env            # macOS/Linux: cp
npm run dev                       # http://localhost:5173
```

The frontend starts on sample data. To use the backend, set `VITE_USE_MOCK_API=false` in
`frontend/.env` and restart `npm run dev`.

Tests, no network needed:

```powershell
python manage.py test             # in backend
npm test                          # in frontend
```

## Risk rules

Wind, rain and snow are classified separately, and the worst level applies.

| Level     | Wind (mph) | Rain (in/hr)   | Snow (in/hr) |
| --------- | ---------- | -------------- | ------------ |
| Low       | below 25   | below 0.10     | below 0.5    |
| Moderate  | 25 to < 35 | 0.10 to < 0.25 | 0.5 to < 1.0 |
| High      | 35 to < 45 | 0.25 to < 0.50 | 1.0 to < 2.0 |
| Severe    | 45 to < 55 | 0.50 to 1.00   | 2.0 to 3.0   |
| No Travel | 55 or more | above 1.00     | above 3.0    |

- **Load:** wind of 45 to < 55 mph is No Travel above 30,000 lb. Wind of 35 to < 45 mph is Severe above
  40,000 lb.
- **Missing data:** a point with a missing reading is Unknown, unless another reading is High or worse.
- **Segments:** each takes the worse level of its two end checkpoints.

## Recommendation

Routes with any No-Travel segment are never recommended. The others are ordered by:

1. Fewest severe miles
2. Fewest high miles
3. Lowest average risk, weighted by distance
4. Shortest travel time

Unknown miles count as severe in this ranking, so missing data never makes a route look better. If every
route crosses No-Travel conditions, nothing is recommended. If the recommended route has incomplete
forecast data, it is labeled provisional.

## Structure

```
backend/
  config/             settings and URLs
  routing/
    osrm.py           finds routes
    open_meteo.py     forecasts and place search
    risk.py           risk rules
    ranking.py        ranking and recommendation
    analysis.py       combines the above into one response
    tests/
frontend/src/
  components/map/     MapLibre map and risk layers
  features/           planner, comparison, weather, checkpoints, history
  services/           route service interface, HTTP and demo adapters
```

The backend alone decides risk and ranking for live data; the UI displays what it receives.

## Known limitations

- Routing uses a car profile: truck height, weight, hazmat and restricted roads are ignored.
- OSRM and Open-Meteo are free public services with usage limits. Long trips can take over a minute, and
  checkpoints without a forecast are shown as Unknown.
- Wind is sustained speed, not gusts.
- Route history lasts until the page is reloaded.
- The API has no authentication; requests are rate limited per client IP.

## More

- [Backend guide](backend/README.md): API, configuration, deployment
- [Frontend guide](frontend/README.md): configuration, demo scenarios, deployment

Map and route data © OpenStreetMap contributors. Weather data by [Open-Meteo.com](https://open-meteo.com/).
