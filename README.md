# Warehouse Management System

A small warehouse management application for a 5×5 shuttle warehouse: 24 single-pallet storage bays (A2–E5) and one transfer point (A1). Users sign in with one of three roles. Technicians load and unload pallets, auditors inspect stock and a 7-day occupancy history, and admins can do everything plus manage user accounts.

This repository is the **React + TypeScript UI** with the **Playwright end-to-end suite**. The API is a separate Django REST Framework repository.

| | |
|---|---|
| UI repository | [github.com/AvaneshJ/wms-ui](https://github.com/AvaneshJ/wms-ui) |
| API repository | [github.com/AvaneshJ/wms-django](https://github.com/AvaneshJ/wms-django) ([setup README at the submitted commit](https://github.com/AvaneshJ/wms-django/blob/01f004e2762c79fe6b68f431066d063a3dcf03ca/README.md)) |
| Hosted UI | https://warehouse-mgmt-xi.vercel.app |
| Browser sign-in | https://warehouse-mgmt-xi.vercel.app/login |
| Hosted API | https://warehouse-mgmt-dbwg.onrender.com |
| Design notes | [DESIGN.md](DESIGN.md) |
| AI usage | [AI_USAGE.md](AI_USAGE.md) |

Demo usernames: `demo_admin`, `demo_auditor`, `demo_technician`. Hosted passwords are not published here.

## Features

- **Floor map:** an interactive 3D view (three.js via React Three Fiber) and an accessible plan grid of all 25 locations. Green = free, red = occupied, hatched yellow = transfer point A1. Every bay also shows its state as text (`FREE` / `OCC`, and `XFER` / `TRANSFER` for A1). Selecting a bay shows its pallet. The map polls every 3 seconds, so changes from other sessions appear within 5 seconds.
- **Load / unload** (technician, admin): a load dialog with validation and the destination preselected; unloading asks for confirmation. Conflicts, such as a bay another user just filled, are explained and the map refreshes.
- **Pallets:** search stored and dispatched pallets by number, barcode, product or bay, with per-pallet movement history.
- **Shuttle:** shuttle SH-01's status, battery and last position, read from the database.
- **Dashboard** (auditor, admin): current counts, a 7-day occupancy chart with its definition, occupancy by column, the longest-stored pallets, stock by product and recent movements.
- **Users** (admin): create auditors and technicians, change roles, set passwords, remove or restore access.
- Works on desktop and phone screens. On phones the plan grid comes first and the 3D view is opt-in.

## Supported runtimes

- Node.js **20.19+ or 22 LTS** (developed and tested on Node 24.16). `.nvmrc` pins 22.
- API: Python 3.12 (see the API README).
- Browsers: current Chromium, Firefox and Safari. The 3D view needs WebGL; without it the page shows a notice and the plan grid still works.

## Run locally

Start the API first. In the API repository:

```bash
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
export EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...   # your own disposable values
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

Then in this repository:

```bash
npm install
VITE_API_BASE_URL=http://127.0.0.1:8000 npm start      # honours HOST and PORT (default 127.0.0.1:5173)
```

Open http://127.0.0.1:5173 and sign in with a demo account.

Instead of exporting variables, you can copy `.env.example` to `.env` in either repository. Both files are git-ignored.

## Environment variables (UI)

| Variable | Used for |
|---|---|
| `VITE_API_BASE_URL`, `API_BASE_URL`, `REACT_APP_API_BASE_URL` | API base URL for the app; the first one set wins (default `http://127.0.0.1:8000`) |
| `HOST`, `PORT` | Dev server address (default `127.0.0.1:5173`) |
| `UI_BASE_URL` or `BASE_URL` | Where Playwright opens the UI |
| `API_BASE_URL` | Where Playwright prepares test data and checks the backend |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_USERNAME` / `_PASSWORD` | Demo accounts used by the tests (usernames default to `demo_*`) |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | JSON report path (default `test-results/results.json`) |

## Tests

The Playwright suite runs against an already running UI and API. It does not start servers.

```bash
npx playwright install chromium
UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000 \
EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=... \
npm test
```

- Chromium only, one worker (the tests share one database), no retries.
- Reporters: `list` plus a full `json` report at `PLAYWRIGHT_JSON_OUTPUT_FILE`.
- A global setup checks the credentials and the API's `/health/`, then loads the UI once. Vite's first-load dependency optimisation can otherwise exceed a test timeout on a cold server.
- Tests create uniquely numbered pallets in bays that are free at the time, and unload them afterwards, so the suite can be repeated on the same database. The user-administration test creates one uniquely named user per run and deactivates it; users are never deleted (by design), so these accumulate as inactive accounts.

**What is covered (20 tests in 6 files):**

| File | Covers |
|---|---|
| `auth-and-map.spec.ts` | wrong password; exact menu per role; technician blocked from the dashboard; all 25 cells match the API, text and state per cell, pallet details |
| `stock-operations.spec.ts` | load then unload through the UI with API cross-check; client validation sends nothing; conflict when another session fills the bay; another session's load appears within 5 s; auditor has no controls and the API returns 403 |
| `map-views.spec.ts` | 3D view has 25 labels and follows plan selection; phone layout (plan first, 3D opt-in, no horizontal scroll) |
| `dashboard.spec.ts` | figures and today's history equal the live map; a new load appears in figures and the movement log; API refuses technicians |
| `pallets.spec.ts` | search by barcode, history drawer, "show on map", then found as dispatched after unload |
| `users.spec.ts` | admin creates a technician who signs in; role change signs them out; removing access blocks sign-in; form validation; non-admins refused |

**Recorded results (28 Nov 2026, local, Windows 10, Node 24.16, Chromium from Playwright 1.65, API on SQLite):**

- Playwright: **20 passed, 0 failed, 0 skipped**, in about 1.1 minutes. Run twice in a row on the same database with the same result.
- API (`python manage.py test` in the API repository): **43 tests, OK**.

**Hosted (28 Nov 2026, run from India against the Vercel UI and the Render API on Neon Postgres):**

- Read-only subset (`auth-and-map`, `map-views`, dashboard figures, API role refusals): **11 passed, 0 failed**. Tests that write data were not run against the hosted demo, to keep its data clean.
- Full suite from a local API connected to the hosted Neon database (about 290 ms per query from India to `us-east-2`): 18 passed; the two longest tests exceeded the 30 s timeout and passed when re-run with a 120 s timeout. On Render the API runs in the same region as the database, so this latency does not apply there.

These results show the covered paths work. They do not prove every feature works.

## Known limitations

- Hosted on free tiers (Vercel, Render, Neon). The Render service sleeps after 15 idle minutes, so the first request after that takes about 30–60 s; the Neon database also suspends when idle and resumes within a second or two.
- One API token per user (DRF `TokenAuthentication`): signing out on one device signs that user out on all devices.
- The failed-sign-in lockout counter is kept in process memory: it resets on restart and is not shared between server processes.
- Day boundaries in the history use the API's `WAREHOUSE_TIME_ZONE` (default UTC); times on screen use the browser's time zone.
- Shuttle status and battery are stored values; there is no simulation or hardware link (not required by the brief).
- The 3D scene is visual. The plan grid is the keyboard, screen-reader and test path.

## Project structure

```
src/
  api/            fetch wrapper (token header, error shape) and API types
  auth/           AuthContext: sign-in, sign-out, role checks mirroring the API
  components/     AppLayout, PlanGrid, Legend, LocationPanel, Load/Unload dialogs
    warehouse3d/  React Three Fiber scene (lazy-loaded)
    login/        animated SVG floor for the sign-in page
  hooks/          useWarehouse (3 s polling), useOperations (load/unload)
  pages/          Login, Map, Pallets, Shuttle, Dashboard, Users
tests/e2e/        Playwright specs and helpers (env, API setup, global setup)
```

## Attribution

Built with React, Vite, Mantine, TanStack Query, React Three Fiber / drei / three.js, Tabler Icons, Recharts (via Mantine Charts), IBM Plex fonts (via Fontsource) and Playwright, each under its own licence. The 3D scene, sign-in illustration and all application code were written for this project. See AI_USAGE.md for how AI tools were used.
