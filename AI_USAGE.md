# AI usage

## Tools

- **Claude Code** (Anthropic), in the Claude desktop app, using the Claude Opus 5.5 model. Used as a coding agent that reads and writes files, runs shell commands and tests, and drives a browser.
- The desktop app's **built-in browser pane**, plus headless Chromium via Playwright, to look at the running app.

No other AI tools were used.

## How I worked

I gave the agent the full brief and a reference illustration of a shuttle warehouse. I asked for a plan first, covering endpoints, authentication, a draft of the map and a UI library recommendation. Then I approved the work in steps, reviewing each step before asking for the next and for a commit.

Decisions I made or steered:

- An **interactive 3D map** built with three.js, inspired by my illustration. The agent warned that a canvas-only map would hurt accessibility and Playwright testing. We agreed on a DOM plan grid alongside the 3D view, sharing one selection state.
- A UI library that avoids the generic "AI-generated" look. **Mantine** was chosen over shadcn/ui and Ant Design, with a restrained industrial theme.
- A **redesign of the sign-in page** after I found it plain and misaligned.

Tasks the agent did:

- the build plan;
- an HTML/three.js draft of the 3D map;
- scaffolding both repositories;
- all API and UI code in steps: auth and roles, load/unload, the 3D map, the dashboard, user admin, pallet search and the sign-in page;
- the Django API tests and the Playwright suite;
- these documents.

## How outputs were checked

Every step was verified by running it, not just by reading the code:

- **API:** `python manage.py test` after each change (43 tests at the end). The test database is created fresh for each run.
- **End to end:** the full Playwright suite against a real running API and UI on a separate SQLite database, **run twice in a row** after each feature to prove it can be repeated. Cleanup was checked afterwards: the stored pallet count went back to its starting value.
- **Manual and visual:** each page checked in the browser at desktop and phone sizes, and in light and dark mode for the sign-in page. Checks included clicking bays in the 3D view, opening dialogs, and checking for horizontal scrolling.
- **Seed:** run twice on the same database (no duplicates) and with a password variable missing (it fails with a clear message).
- **Production build** (`npm run build`) checked, including that three.js lands in its own chunk.

## Concrete problems found and fixed

These came up during verification; each was fixed and re-tested:

1. **Login returned 403 instead of 401 for a wrong password.** DRF converts `AuthenticationFailed` to 403 when a view has no authentication classes. Now returns 401.
2. **The login rate limit broke repeated test runs.** It was 20 sign-ins per minute per IP; the second consecutive Playwright run got 429s. It would also block a real warehouse with many devices on one network. Replaced by a lockout that counts only failed attempts per username and IP. The first version keyed on `X-Forwarded-For`, which a client can spoof; changed to `REMOTE_ADDR`.
3. **Quantity silently changed.** Mantine's number input clamped `0` to `1` on blur, so an invalid quantity became a different valid one. Found by the validation test; clamping is now turned off and an error is shown.
4. **First Playwright test timed out on a cold dev server** (Vite optimises dependencies on first load). Added a global setup that warms the UI and checks the API and credentials first. Re-tested with Vite's cache deleted, after finding that an earlier "passing" run had actually hit a stale server still on the port.
5. **Time-of-day bug in a dashboard API test.** It loaded a pallet at 09:00 today, which would be in the future if the suite ran before 9 a.m. It now uses the start of today.
6. **Dark-mode button contrast:** white text on light grey. Mantine's `autoContrast` did not fix it (it used the light-mode shade); fixed by using a darker shade in dark mode, then verified the computed colours in the browser.
7. **Two user-admin API tests were convoluted** and hard to explain. Rewritten to be simple. Writing them out also showed that the "last admin" guard can only be reached in a race, which is now stated in the test and in DESIGN.md.
8. **Seed occupancy too high** (19 of 24 bays occupied, leaving little room to test loading). The seed now keeps occupancy roughly between 9 and 16.
9. **Sign-in illustration:** the first version's truck was a plain cube on top of a floor label, and the bottom text was clipped at 1366×768. Both fixed after screenshot review.
10. **Brittle test selectors** in my own tests: Mantine adds an asterisk to required labels, and the segmented control hides its radio inputs. The tests now find these the way a user would.
11. **`.env` values with quotes.** `neon env pull` writes `DATABASE_URL="…"`; the API's small `.env` loader kept the quotes, giving an invalid URL. The loader now strips matching quotes.

## Remaining uncertainty

- Hosted deployment (Vercel UI, Render API, Neon Postgres) was checked with a read-only Playwright subset (11 passed), plus API checks for HTTPS redirect, CORS and sign-in for all three roles. The write-path tests ran against the same Neon database from a local API, not through the hosted UI.
- Concurrency safety relies on the database constraints and the shuttle row lock. Two requests racing for the same bay are handled by the constraint path, but I have not load-tested real simultaneous requests.
- The 3D view has only been checked in Chromium (desktop app and Playwright), not on real phones or Safari.
- Accessibility: plan-grid labels, the text state on cells and the chart table were checked; no full screen-reader or automated a11y audit has been done.

## My own review

I directed the work and reviewed it step by step rather than accepting it in one go.

**Design and scope**

- I set the product direction: the 3D shuttle-warehouse view based on my own illustration, a UI that does not look generic, and a sign-in page redesign when the first version looked plain and misaligned.
- I accepted the agent's argument for keeping a DOM plan grid next to the 3D view, because I wanted the map to stay usable with a keyboard and testable with Playwright.
- I reviewed the build plan (endpoints, roles, data model, hosting) before any code was written.

**Code I read and can explain**

- `wms-api/warehouse/services.py`: how load and unload validate input, lock the shuttle row and turn a database constraint clash into a readable 409.
- `wms-api/accounts/permissions.py` and the views: which role can call which endpoint, and why the API enforces this rather than only the UI hiding buttons.
- `wms-api/warehouse/management/commands/seed_demo.py`: why it is safe to run repeatedly, and where the demo history comes from.
- `wms-ui/src/auth/` and `wms-ui/src/hooks/useWarehouse.ts`: token sign-in, role checks and 3-second polling.

**Running and testing it myself**

- I ran the app locally and signed in as admin, auditor and technician to check that each role sees the right pages.
- I loaded and unloaded pallets on the map and watched the 3D view and the dashboard update.

**Deployment**

- I created the GitHub repositories, the Neon Postgres project, the Render web service and the Vercel project myself. I chose the settings (free plans, Ohio region next to the database, root directories) and entered the environment variables and demo passwords.
- I first put both apps in one repository, then split them into `wms-django` and `wms-ui` when I saw the submission needs each app at its repository root.
- I signed in to the hosted site with the demo accounts after deployment. I signed it with all the three demo accounts and checked if the rules set were working or not.
