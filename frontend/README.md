# Weather-Aware Truck Routing: frontend

React + TypeScript app for comparing truck routes by weather exposure, travel time and load. In
development it runs on a deterministic demo adapter by default, or on the Django API in `backend/`.
Production builds use the API by default.

## Run it

Requires Node 22 (22.22 or newer).

```bash
npm install
cp .env.example .env   # optional; the defaults work
npm run dev            # http://localhost:5173
```

| Script              | Purpose                                    |
| ------------------- | ------------------------------------------ |
| `npm run dev`       | Development server                         |
| `npm run build`     | Type check and production build to `dist/` |
| `npm run preview`   | Serve the production build                 |
| `npm test`          | Unit and interaction tests (Vitest)        |
| `npm run lint`      | ESLint, including accessibility rules      |
| `npm run typecheck` | TypeScript only                            |

When hosting `dist/`, send unknown paths to `index.html` so that `/history` works on reload.

## Configuration

| Variable              | Development default     | Production default   | Meaning                                    |
| --------------------- | ----------------------- | -------------------- | ------------------------------------------ |
| `VITE_USE_MOCK_API`   | `true`                  | `false`              | `true` demo adapter, `false` real HTTP API |
| `VITE_API_BASE_URL`   | `http://localhost:8001` | empty (same origin)  | Django origin                              |
| `VITE_API_TIMEOUT_MS` | `180000`                | `180000`             | Request timeout                            |
| `VITE_MAP_STYLE_URL`  | OpenFreeMap Positron    | OpenFreeMap Positron | MapLibre style JSON                        |

Vite reads these at build time. Restart the dev server after changing them.

## Try the demo

Choose **Fill sample trip**, then **Analyze routes**. The demo bar selects the scenario for the next
analysis:

| Scenario              | Demonstrates                                                    |
| --------------------- | --------------------------------------------------------------- |
| Mixed conditions      | Every risk level, No-Travel on one route, a data gap on another |
| No safe route         | No-Travel on all routes, so nothing is recommended              |
| Mostly clear          | A route that meets the safety criteria                          |
| Incomplete forecast   | Missing readings and a provisional recommendation               |
| No alternatives found | Successful response with zero routes                            |
| Service failure       | Error state and retry                                           |

In Mixed conditions, route A shows the load-related wind override for loads over 30,000 lb. Choosing a city other than Denver or
Salt Lake City shows the unsupported-trip error.

## Structure

```
src/
  app/            App, router
  components/     common, feedback, forms, layout, map (MapLibre)
  config/         env.ts (only reader of import.meta.env), map.ts
  features/       route-planner, route-comparison, weather-analysis, checkpoints, route-history
  services/
    routeService.ts   RouteService interface, the only thing the UI depends on
    index.ts          picks the adapter from configuration
    api/              HTTP client, HTTP adapter, wire types
    mock/             demo adapter, demo risk rules, fixtures
  utils/          formatting and risk presentation
```

- The UI does not classify, rank or recommend. Risk levels, miles, scores and recommendation text
  are displayed as supplied. Demo versions of those rules live only in `services/mock`, and ESLint
  blocks UI code from importing them.
- State is one reducer in `features/route-planner/state`. Route history is in memory only.
- The heatmap is colored route segments built from checkpoint forecasts. It is not radar.

## Use the Django API

Start the API as described in `backend/README.md`, set these in `.env`, and restart the dev server:

```
VITE_USE_MOCK_API=false
VITE_API_BASE_URL=http://localhost:8001
VITE_API_TIMEOUT_MS=180000
```

## Deploy to Vercel

Deploy the API first (see `backend/README.md`), then:

1. **Add New > Project**, import the same repository and set **Root Directory** to `frontend`. Vercel
   detects Vite; `vercel.json` handles reloads on `/history`.
2. Set `VITE_API_BASE_URL=https://<backend>.vercel.app`. The build stops with an error without it.
   For a demo with sample data only, set `VITE_USE_MOCK_API=true` instead.
3. Deploy, then add this site's URL to `CORS_ALLOWED_ORIGINS` in the API project and redeploy the API.

Use the production URL. Preview deployments have their own URLs, which the API's CORS list rejects
unless you add them.

## Map provider

The default basemap is [OpenFreeMap](https://openfreemap.org) Positron: no API key, attribution
required (shown on the map). It is a donation-funded public service without an uptime guarantee, so
for production use a commercial provider (MapTiler, Stadia Maps and others) or self-hosted tiles via
`VITE_MAP_STYLE_URL`. Any key in that URL is visible to users; restrict it by domain. If the style
cannot load, the app draws routes on a blank basemap and offers a retry.

## Demo data

Route geometry was captured once from the public OSRM server, derived from OpenStreetMap (© OpenStreetMap
contributors, ODbL), and simplified. Nothing is fetched at runtime. Durations are car-profile
estimates with no truck restrictions. Weather is synthetic and deterministic, and the demo
risk limits copy `backend/routing/risk.py`.

## Known limits

- Times are entered and shown in the browser's time zone, not the origin's.
- Map checkpoints are mouse and touch targets; keyboard users reach them through the checkpoint table.
