# Design

How I interpreted the brief, how the system is put together, and the decisions behind it. File references point at the two repositories: `wms-api/…` (Django, the `wms-django` repository) and `wms-ui/…` (this repo).

## 1. Interpretation

- The floor is a fixed 5×5 grid. **A1 is the transfer point**, not storage. The other **24 bays hold one pallet each**.
- **Load** = palletise at A1, then the shuttle moves the pallet to a chosen free bay. **Unload** = the shuttle brings a bay's pallet back to A1, where it **leaves stock immediately** (no tray-clear step). Both complete instantly; no movement simulation.
- An unloaded pallet is **kept as a dispatched record**, not deleted. This keeps the audit trail and lets the occupancy history be computed from real data.
- Roles are exclusive: **Technician** (load/unload), **Auditor** (read-only, dashboard), **Admin** (everything plus user administration). Everyone can view the map, pallet details, pallet search and shuttle status.
- The backend enforces every restriction; the UI only mirrors it.

## 2. Architecture

```
Browser (React + Mantine + TanStack Query)
   │  Authorization: Token <key>       JSON, polling every 3 s for the map
   ▼
Django REST Framework API ──► SQLite (local, SQLITE_PATH) / Postgres (hosted, DATABASE_URL)
```

- **UI:** Vite + React 18 + TypeScript. Mantine for components; IBM Plex Sans/Mono; React Three Fiber for the 3D floor, lazy-loaded in its own chunk. One fetch wrapper (`src/api/client.ts`) adds the token, normalises errors and signs the user out on a 401.
- **API:** Django 5.2 + DRF 3.16, two apps. `accounts` holds the user model, sign-in and user administration. `warehouse` holds locations, pallets, movements, the shuttle, operations, the dashboard and pallet search. Business rules for stock live in `warehouse/services.py`, not in views.

### Data model

```
User(role: ADMIN | AUDITOR | TECHNICIAN, is_active)
Location(code PK "A1".."E5", column, row, kind: TRANSFER | STORAGE)        25 fixed rows
Pallet(pallet_number, barcode, product_name, quantity, status: STORED | DISPATCHED,
       location → Location (null once dispatched), loaded_at/by, unloaded_at/by)
Movement(type: LOAD | UNLOAD, pallet → Pallet, location → Location, performed_by → User, created_at)
Shuttle(code "SH-01", status, battery_percent, last_location → Location, updated_at)
```

Database constraints (`warehouse/models.py`) back up the application checks:

- at most one `STORED` pallet per location;
- pallet number unique among stored pallets, and barcode likewise (a number may return after dispatch);
- quantity between 1 and 9999;
- status consistent with location (`STORED` ⇒ has a location and no unload time; `DISPATCHED` ⇒ no location and has an unload time);
- battery ≤ 100.

Foreign keys to users and pallets are `PROTECT`, so history can never point at a deleted row.

## 3. Authentication and permissions

- **DRF `TokenAuthentication`.** `POST /api/auth/login/` returns a token. The UI stores it in `localStorage` and sends it as `Authorization: Token …`. `POST /api/auth/logout/` deletes it.
  - *Why not session cookies:* the hosted UI and API are on different domains. Cross-site cookies need `SameSite=None`, CSRF handling, and are blocked by some browsers.
  - *Why not JWT:* refresh and blacklist machinery for no benefit here. A DRF token is one table row, revocable by deleting it. DRF already rejects inactive users.
  - *Trade-offs:* a token in `localStorage` can be read by injected script. Mitigated by React's escaping, no `dangerouslySetInnerHTML` and no third-party scripts. DRF keeps one token per user, so signing out on one device signs that user out everywhere.
- **Failed-sign-in lockout:** 10 failed attempts for a username from one IP lock that pair for 5 minutes (`accounts/views.py`). Successful sign-ins are never limited, so many devices behind one network can sign in. An earlier per-IP limit on *all* sign-ins broke repeated test runs, which is what showed the problem. The key uses `REMOTE_ADDR`, not the spoofable `X-Forwarded-For`. Behind a hosting proxy that makes the limit effectively per username. The counter lives in Django's local-memory cache, so it is per process and resets on restart.
- **Permission classes** (`accounts/permissions.py`):

| Endpoint group | Technician | Auditor | Admin |
|---|:-:|:-:|:-:|
| Map, pallet search and detail, shuttle | ✓ | ✓ | ✓ |
| Load / unload | ✓ | – | ✓ |
| Dashboard, movement log | – | ✓ | ✓ |
| User administration | – | – | ✓ |

A wrong role gets **403**, no or invalid token **401**. The UI hides controls and routes the same way (`src/auth/AuthContext.tsx` `can.*`). Tests check the API refusals directly, not just the hidden buttons.

## 4. Workflows

### Load (`POST /api/operations/load/`)

1. Validate input: pallet number `^[A-Z0-9-]{3,20}$` (upper-cased); barcode 8–14 digits (EAN-8 to GTIN-14); product name 1–100 characters (whitespace collapsed); quantity whole number 1–9999; destination a storage bay (A1 and unknown codes are rejected with a message).
2. In one transaction: lock the shuttle row. Refuse if the shuttle is `FAULT` or `OFFLINE`, if the bay is occupied, or if the pallet number or barcode is already in stock. Then create the pallet and a `LOAD` movement, and set the shuttle's last location.
3. If two requests race past step 2, the unique constraint rejects the second, and its `IntegrityError` becomes a 409.
4. Response: the pallet plus the full new floor state. The UI swaps it into its cache, so the change shows immediately without waiting for the next poll.

### Unload (`POST /api/operations/unload/`)

1. The UI asks for confirmation (the pallet leaves stock), then sends `{location, pallet_id}`.
2. In one transaction: lock the shuttle; find the stored pallet in the bay; **refuse if it is not the pallet the user was looking at** (`pallet_changed`). That can happen when another session unloaded and reloaded the bay in between. A conditional `UPDATE … WHERE status='STORED'` makes a double unload a 409 instead of a silent success. Record an `UNLOAD` movement.

### Errors

Every error has one shape, `{detail, code, fields?}` (`config/exceptions.py`):

- **400** invalid input, with messages per field, which the UI puts on the matching form fields;
- **401** not signed in;
- **403** wrong role;
- **404** unknown record;
- **409** the warehouse state does not allow it. Codes: `location_occupied`, `location_empty`, `duplicate_pallet`, `duplicate_barcode`, `shuttle_unavailable`, `pallet_changed`, `concurrent_change`. On a 409 the UI shows the message and refetches the map.

Client-side validation mirrors the server rules. Out-of-range quantities show an error rather than being silently clamped (Mantine's default clamping would have turned 0 into 1).

### Live updates

The map polls `GET /api/warehouse/` every **3 s** while the tab is visible, and refetches when the tab regains focus. That leaves 2 s of margin on the 5-second requirement; a test asserts it across two sessions. Polling was chosen over WebSockets for simplicity on free hosting.

### User administration (`accounts/admin_api.py`)

- Admins create **auditors and technicians only**. The brief says admins assign those roles; admin accounts come from the seed command or `createsuperuser`.
- **Remove access = deactivate**, never delete: history references users. Access can be restored.
- Removing access or changing a role deletes the user's token, so the change takes effect immediately. Setting a password signs the user out everywhere, except the admin's own current session.
- An admin cannot change their own role or access; admin accounts keep the admin role. A guard refuses to deactivate the last active admin. Through the API this is only reachable in a race between two admins, and its test says so.
- Passwords use Django's validators (minimum 8 characters, not a common password) and may not contain spaces. Usernames are unique ignoring case.

## 5. Auditor dashboard and the history chart

**What a daily value means.** For day D (in `WAREHOUSE_TIME_ZONE`, default UTC):

> **Occupied(D)** = pallets with `loaded_at ≤ end of D` and (`unloaded_at` is empty or `> end of D`), i.e. in storage at 23:59:59 that day.
> **Free(D)** = 24 − Occupied(D). **Loads/Unloads(D)** = movements recorded during D.
> For **today**, "end of day" is **now**, so today's bar always equals the live map.

The values are **computed from the pallet rows**, not stored as snapshots (`warehouse/dashboard.py`). The chart and the map therefore cannot disagree, and the definition is testable: an API test builds pallets that stay, leave the same day, stay overnight, and arrive today, then checks every day's value.

**Sample history.** `seed_demo` creates the history only when the database has no pallets at all:

- a fixed random seed (2408);
- 11 pallets of opening stock loaded in the week before the chart window;
- then one shift per day (07:00–18:00) for the last 7 days plus today, with 1–5 loads and 1–4 unloads per day, nudged to keep occupancy roughly between 9 and 16.

Timestamps are relative to when the seed runs, so the chart always covers the last seven days. On a fresh database the previous seven days come out identical every time. **Today's events are only replayed up to the moment the seed runs**, so today's figures, and therefore the starting stock, depend on the time of day. The pallets still stored at the end of the replay *are* the current stock. History and current state come from the same rows.

The page also shows units in stock, distinct products, today's loads and unloads, occupancy per column (column A has 4 bays), the five longest-stored pallets, stock by product, and the last 20 movements. The chart's numbers are repeated in a table for screen readers.

## 6. Floor map UI

- **Two views of one selection state.** The **plan grid** is a 5×5 grid of real buttons, for example `aria-label="C3, occupied, pallet PAL-1042"` and `data-testid="cell-C3"`. It is the keyboard, screen-reader and Playwright path. The **3D view** (React Three Fiber) is the visual one. Clicking a bay in either view selects it in both.
- **State shown three ways:** colour, a text label (`FREE`/`OCC`/`XFER`, also on 3D labels), and the legend. A1 has a distinct yellow/black hatch.
- **3D specifics:** rendered on demand (`frameloop="demand"`); the shuttle glides to its `last_location`; isometric and top-down cameras; respects `prefers-reduced-motion`. Without WebGL, or if the scene crashes, a notice replaces it.
- **Phones:** the plan grid and bay details come first; 3D is behind "Show 3D view". No horizontal scrolling (tested).
- **Look:** concrete greys, one safety-yellow accent, green and red reserved for bay state, monospace for codes, square-ish corners. The sign-in page has an original animated isometric SVG of the floor (no three.js there, so it stays light).

## 7. Setup, data and environments

- `python manage.py seed_demo` is idempotent:
  - get-or-create the 25 locations and SH-01;
  - create or update the three demo users from the `EVAL_*` variables (it stops with an error if a password is missing, and never invents one);
  - add sample stock only into an empty pallet table.

  It never modifies or deletes other users or existing stock. No destructive reset command is offered.
- Local: SQLite at `SQLITE_PATH`. Hosted: Postgres via `DATABASE_URL`. **Material difference:** `select_for_update` is a no-op on SQLite, which serialises writes itself; the database constraints protect correctness on both.
- `evaluation.json` (API): runs `seed_demo`, uses `/health/` (checks the database, no auth) as the readiness path, and sets `CORS_ALLOWED_ORIGINS` to the UI URL.

## 8. Trade-offs and deferred work

| Decision | Trade-off |
|---|---|
| Polling over WebSockets | Up to 3 s delay and constant small requests; simple and works on free hosting |
| DRF tokens in `localStorage` | Exposed to XSS if any slipped in; one token per user means sign-out is global |
| Derived history instead of daily snapshots | One count query per day (7 queries); fine at this size, would need snapshots or indexes at scale |
| Deactivate instead of delete users | Inactive accounts accumulate (including one per Playwright run) |
| In-memory lockout counter | Per process; resets on restart |
| Fixed 5×5 layout in code | Not configurable, as the brief defines it |

**Not built (out of scope or deferred):**

- pallet moves between bays and partial picks;
- multiple shuttles; shuttle status editing or battery simulation;
- self-service password reset;
- an editable product catalogue (product names are free text);
- WebSocket updates;
- pagination beyond the first 100 pallet search results (the UI says when results are truncated).
