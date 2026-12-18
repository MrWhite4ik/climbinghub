# ClimbingHub

A climbing logbook. Climbing days appear on a GitHub-style yearly heatmap.
Clicking a day opens that session: every boulder or route climbed, with grade,
style, photos, beta and an exact location on a satellite map.
It starts as a web app (PWA) and later ships to the App Store and Google Play
from the same codebase.

Read these first:
- `docs/SPEC.md`: what the app does (features, data, screens)
- `docs/ROADMAP.md`: phases and progress
- `docs/DECISIONS.md`: open and settled technical decisions
- `docs/MARKET.md`: similar apps and how we differ

## Stack

- npm workspaces monorepo, Node 22 (`.nvmrc`)
- App: Angular 22 + Ionic 9 + Capacitor 9 (one codebase → web, iOS, Android)
- API: NestJS 12 + Mongoose, TypeScript (strict) end to end
- DB: MongoDB 8.0, with 2dsphere indexes for location queries
- Images (phase 4): S3 (pre-signed uploads) + CloudFront; local S3 emulator
  still to choose (see `docs/DECISIONS.md`)
- Local dev: Docker Compose (mongo, api)
- Tests: Vitest everywhere; Playwright for browser tests of the app

## Layout

- `apps/mobile/`: Ionic Angular app (web + native). User-facing text lives
  in `src/app/texts.ts`. API base URL in `src/environments/`.
- `apps/api/`: NestJS API, all routes under `/api`. Settings come from
  environment variables through `src/config.ts` (validated, with local
  defaults). `configureApp()` holds the HTTP setup shared by `main.ts` and
  the e2e tests.
- `packages/shared/`: types and pure domain logic shared by app and API
  (grade systems and conversion, heatmap aggregation, validation). No
  framework imports. Fully unit-tested. Built to `dist/`; the root scripts
  build it first.

## Commands (from the repo root)

- `npm run db:up` / `npm run db:down`: start or stop MongoDB in Docker
- `npm run dev:api`: API on http://localhost:3000/api (needs `db:up`)
- `npm run dev:mobile`: app on http://localhost:4200
- `docker compose up -d --build`: MongoDB + API, both in Docker
- `npm run seed` (API running) / `npm run db:reset`: sample data in the
  local database / empty it
- `npm run lint`, `npm test`, `npm run build`
- `npm run test:browser`: Playwright tests. They start their own app (port
  4300, `e2e` configuration) and API (port 3100, MongoDB in memory), so they
  never touch the dev servers or local data. On a machine without
  Chromium's system libraries, `npm run test:browser:docker` runs them in
  the official Playwright image.

## Gotchas

- The API is ESM only: relative imports end in `.js`, there is no
  `__dirname` (use `import.meta.dirname`), mocks are `vi.fn()`.
- Ionic patches `textContent` and `childNodes` on some components; in unit
  tests read rendered text from `innerHTML`.
- In browser tests, find Ionic segment buttons by `data-testid`: Angular
  sets `[value]` as a property, so `[value="x"]` selectors don't match.
- In browser tests, select an `ion-input`'s field with
  `locator('input:not(.cloned-input)')`: Ionic's scroll assist briefly adds
  a disabled copy of a focused input that sits low on the page.
- Browser tests share one development user. A test that changes user
  settings runs in its own Playwright project after the others
  (`playwright.config.ts`) and resets them.
- Show field errors as our own elements under the field, not with
  `ion-input`'s `errorText`: Ionic rewrites the host classes it depends on.
- Modal content components need `host: { class: 'ion-page' }`.
- API errors reach the app as `message: string[]`; `errorMessages()` in
  `core/api-errors.ts` turns any failure into messages to show.
- API e2e tests run the whole app against MongoDB in memory
  (`mongodb-memory-server`, version pinned in `apps/api/package.json` to
  match Docker). Helpers in `apps/api/test/test-app.ts`.
- Mongoose fields typed as string unions need `@Prop({ type: String })`.
- Every user-owned query filters by `userId` (from `@CurrentUserId()`);
  someone else's id is a 404, never a 403.
- After changing `packages/shared`, rebuild it (`npm run build:shared`) or
  run its `dev` script so the app and API see the change.
- The app dev server compiles `packages/shared` into the app
  (`prebundle.exclude` in `apps/mobile/angular.json`), so a rebuilt shared
  package shows up live. Without that, Vite pre-bundles it into
  `apps/mobile/.angular/cache`, which survives restarts, and pages go blank
  with "does not provide an export named …". If that ever happens: stop
  `npm run dev:mobile`, delete `apps/mobile/.angular/cache`, start again.
- If the app build failed because an imported file did not exist yet (e.g.
  a route added before its page), `npm run dev:mobile` may not recover when
  the file appears: restart it. Create new files before referencing them.
- `npm run db:reset` drops the database with its indexes; restart the API
  afterwards so Mongoose creates the unique indexes again.
- The map's MapTiler key lives in `apps/mobile/src/assets/config.local.json`
  (git-ignored; start from `apps/mobile/config.local.example.json`). Without
  it the map shows a setup message. The e2e build uses blank tiles and never
  calls MapTiler. The key only works from origins allowed in MapTiler
  (format `host:port`, e.g. `localhost:4200`).
- MapLibre's web worker is copied into `src/assets/maplibre/` (git-ignored)
  by `apps/mobile/scripts/copy-maplibre-worker.mjs` before `npm start` and
  `npm run build`. A blank map with a 404 for the worker: run that script.
- In browser tests, check a disabled `ion-button` with
  `toHaveAttribute('aria-disabled', 'true')`, not `toBeDisabled()`. Pan the
  map with the arrow keys on `.maplibregl-canvas`: under touch emulation
  mouse drags don't pan it.
- API e2e tests: `startApp()` waits for every model's indexes, so tests
  never race Mongoose building them in the background.
- Custom ion-icons (`addIcons`): a `data:image/svg+xml;utf8,` URL must hold
  the SVG as plain text. ion-icon parses it as HTML; a percent-encoded SVG
  renders nothing in the browser and throws in unit tests.
- Browser tests share one map: markers on the same spot fold into one, so
  every test that pins places picks a random spot of its own.
- Judge test runs by their exit code: Vitest can print "all passed" and
  still fail the run on unhandled errors.

## Rules

- Grades: store the grade exactly as entered (label + scale) next to its
  difficulty number. Never compare grade strings directly; always use
  `packages/shared` grade logic (`parseGrade`, `formatDifficulty`,
  `compareGrades`). The tables in `packages/shared/src/grades/tables.ts`
  are the source of truth: changing a number needs a decision first.
- Climbs vs ascents: a `Climb` is the boulder or route (shared); an
  `Ascent` is one person's log of it. Never put personal data on a climb.
- Dates: a session belongs to the local calendar day where it happened.
  Store the timezone with the session so the heatmap never shifts days.
- Locations: places are public by default (pins, boulder photos, beta).
  A creator can keep a spot private or crew-only, and "sensitive access"
  areas never expose their coordinates. Every query that returns or
  searches coordinates goes through `PinVisibilityPolicy`. Strip EXIF data
  from any photo that others can see.
- The heatmap must work with a keyboard and a screen reader, and must not
  rely on colour alone.
- All user-facing text in one place, so translations can be added.

## How we work

- Ask before creating, changing or deleting files, and before any git push.
- Every task gets its own branch from an up-to-date `main`
  (`feature/<name>`). Build and test on the branch, then the user checks the
  front end in the browser. Commit, push and merge to `main` only after
  they approve.
- Test first for everything in `packages/shared`.
- Tests and lint must pass before a commit.
- Update `docs/ROADMAP.md` when an item is finished, and `docs/DECISIONS.md`
  when a decision is made.

## Accounts and privacy

- Personal project: personal GitHub account and personal git identity only,
  never the work account.
- Never commit secrets, `.env` files, API keys, personal paths or real
  photos with GPS metadata. Scan before the first public push.
