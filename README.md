# Ocean Watch — Ride the Waves. Protect the Ocean.

An immersive 3D surfing platform built for the **Surfrider Foundation challenge**: it helps surfers
prepare their sessions while collecting environmental data to monitor ocean pollution.

> Concept project — not an official Surfrider Foundation website.

## Quick start

```bash
npm install
npm run dev        # website on http://localhost:5173 + backend started automatically
```

That is all: no configuration file is needed.

```bash
npm start          # production: builds the site and serves site + API on http://localhost:8787
```

**Deploy online (one click):** on [Render](https://render.com), choose *New + → Blueprint* and pick this
repository. `render.yaml` builds the site and runs the server on a single public URL.

Requires Node 18+. No API keys are needed.

## Stack

| Concern | Library |
|---|---|
| UI | React 19 + Vite 6 |
| 3D ocean | Three.js via `@react-three/fiber` (custom GLSL shaders) |
| Animation | Framer Motion, Lenis (smooth scrolling) |
| Map | Leaflet + react-leaflet, OpenStreetMap tiles |
| Charts | Recharts |
| Storage | IndexedDB (falls back to localStorage) |

## Features

- **Hero**: a full-screen, real-time 3D ocean.
  - **Waves**: Gerstner (trochoidal) swell with deep-water dispersion and slowly drifting wave sets, so the
    sea does not visibly repeat.
  - **Water shading**: Fresnel reflections of a shared sky model, sun glitter, light passing through backlit
    crests, darker colour where you look deeper into the water, and haze toward the horizon.
  - **Foam**: whitecaps appear where the surface folds, plus a whitewater trail behind each surfer.
  - **Interaction**: moving the pointer makes ripples. Clicking sends out expanding rings and a burst of spray.
  - **Surfers**: rigged human characters (GLB) on a modelled shortboard. They are posed and animated in code
    (crouch, carve, arm balance, head looking down the line) and follow the slope and direction of the waves,
    throwing spray off the rail.
  - **Performance**: shaders compile asynchronously and the loader stays up until the first real frame.
    Quality adapts to the GPU (high / medium / low) and the resolution adjusts to the frame rate.
    Rendering pauses when the hero is off-screen. Devices without WebGL, or with reduced motion turned on,
    get a CSS fallback.
- **Surf conditions**: **live** weather, waves, swell, wind, sea temperature and modelled tide from
  [Open-Meteo](https://open-meteo.com) (free, no key). Also: a session outlook built from simple
  rules, and a surfer-health warning based on rainfall over the last 48 h.
- **Surf spots**: an interactive map with break info, pollution indicators built from community reports
  (within 5 km, last 90 days) and a slot for official water-quality results.
- **Session tracking**: start and finish sessions (by spot or GPS). Each one records its duration,
  date, location and a snapshot of the live conditions. History, rating, notes and delete are included.
  An active session survives a page reload.
- **Pollution reporting**: choose one or more pollution types, a severity, up to 4 photos (compressed
  on the device), a location (spot, map pin or GPS), the date and time, and a description. The form
  is validated before saving.
- **Dashboard**: KPIs, an activity timeline, pollution by type, severity mix, the most-reported spots
  and surfing activity, with a time-range filter. The data can be exported as JSON or CSV for analysts.
- **Mission**: the Surfrider mission and why pollution matters for surfers' health.

## Data policy: nothing is made up

- Conditions come live from Open-Meteo. These are **model forecasts**, labelled as such.
- Pollution indicators and dashboard figures come **only** from data recorded in the app.
  With no data, you see empty states, never sample numbers.
- `src/data/spots.js` holds geography and break descriptions only, with no environmental values.

## Backend (included)

`server/index.js` is a Node.js backend with no dependencies. `npm run dev` starts it automatically,
and the app reaches it on the same address under `/api`.

- **Collects the data**: every finished session and pollution report is sent to the server, so the
  dashboard and the spot indicators show data from **all surfers**, not just this browser.
- **Works offline**: records are saved on the device first. If the upload fails (no network at the
  beach, server down), they are **sent again automatically** when the app opens, when the network comes
  back, and every minute. The server ignores duplicates, so retries are safe.
- **Official water quality**: on start-up the server downloads the official dataset
  *Qualité des sites de baignade* (Ministère de la Santé, on data.gouv.fr), keeps a copy for 30 days,
  and answers with the classification of the nearest monitored site. These classifications only cover
  the summer bathing season, which is exactly the gap Surfrider wants to close.

| Endpoint | Purpose |
|---|---|
| `POST /api/sessions`, `POST /api/reports` | receive a record (validated; same `id` = update, never a duplicate) |
| `GET /api/sessions`, `GET /api/reports` | all records (`?photos=1` to include report photos) |
| `GET /api/stats` | totals for Surfrider analysts: sessions, hours in the water, off-season sessions, reports by type and spot |
| `GET /api/sites/nearest?lat=&lng=` | official bathing-water classification near a point |
| `GET /api/health` | health check |

Optional server settings: `PORT`, `API_KEY` (then required as `Authorization: Bearer …` on POST),
`CORS_ORIGIN`, `DATA_DIR` (default `server/data`, ignored by Git), `QSB_CSV_URL` (direct link to the
official CSV if the data.gouv.fr lookup changes).

## Loading screens: Litha Coffee Surf

Every real wait uses our **Litha Coffee Loading** challenge component (`src/services/coffee.js`, library in
`src/vendor/litha-coffee-surf/`): a surfer rides a sea under a latte sun.

- Starting a session (live conditions snapshot), sending a report: full-screen loader with a success jump.
- Live conditions, photo compression, official water quality: compact loader that leaves the page usable.
- Errors: the sea turns stormy and the surfer wipes out.
- It never shows a fake percentage, and stays hidden for operations shorter than 220 ms.
- Theme `waves` matches the official palette; `coffee` is the espresso-sea variant (one word in `src/services/coffee.js`).

## Optional settings

Nothing is required. To point the app elsewhere, copy `.env.example` to `.env.local`:

| Variable | Purpose | Status by default |
|---|---|---|
| `VITE_WATER_QUALITY_API_URL` / `_KEY` | Another bathing-water provider (`src/services/waterQuality.js`) | Defaults to the included server (`/api`) |
| `VITE_SURFRIDER_API_URL` / `_KEY` | Another data backend; `off` keeps data on the device only | Defaults to the included server (`/api`) |
| `VITE_OPEN_METEO_*_URL` | Override Open-Meteo endpoints | Optional |

## Project structure

```
src/
  components/
    three/     Ocean shader, sky, surfers, particles, scene
    map/       Leaflet base map, markers, pickers
    layout/    Navbar, footer, smooth scroll
    ui/        Reveal, cards, states, toasts, error boundary…
  sections/    Hero, Conditions, Spots, Sessions, Report, Dashboard, Mission
  services/    Open-Meteo, water quality, backend sync, IndexedDB, export, contexts
  hooks/       useAsync, useSurfConditions, useGeolocation, useCountUp
  data/        Spot catalogue, pollution taxonomy
  config/      Env access, official palette
  styles/      Global tokens + section styles (palette only)
```

## 3D assets

See `public/models/CREDITS.md`. The surfer is the Mixamo "Michelle" character, with its unused dance animation removed and compressed with meshopt to 1.8 MB. It loads only after the ocean is visible. The surfboard is procedural (`surfboardGeometry.js`), and the skeleton is posed in `surferRig.js`.

## Palette

`#001D39` (extra-dark background) · `#0A4174` · `#49769F` · `#4E8EA2` · `#6EA2B3` · `#7BBDE8` · `#BDD8E9`. These are defined once in
`src/styles/global.css` and `src/config/palette.js`. The shaders, charts and map markers use them too.
