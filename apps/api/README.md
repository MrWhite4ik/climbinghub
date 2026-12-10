# @climbinghub/api

NestJS API for ClimbingHub. All routes are under `/api`.

Run it from the repository root (see the main README): `npm run db:up`, then
`npm run dev:api`.

| Endpoint | What it does |
|---|---|
| `GET /api/health` | API status and whether MongoDB answers (`ok` or `degraded`) |
| `POST /api/locations` | Create a crag or gym: `{ name, type: "crag" \| "gym" }` |
| `GET /api/locations?q=` | Find locations by name (case ignored) |
| `GET /api/locations/:id/climbs?q=` | Climbs at a location, with their consensus grade |
| `POST /api/sessions` | Start a session: `{ date, timeZone, locationId, durationMinutes?, notes? }` |
| `GET /api/sessions?from=&to=` | Your sessions, newest first, with summaries (dates inclusive) |
| `GET /api/sessions/:id` | One session with all its ascents |
| `DELETE /api/sessions/:id` | Delete a session and its ascents |
| `POST /api/sessions/:id/ascents` | Log a climb: `{ climbId \| newClimb, style, attempts?, suggestedGrade?, rating?, notes? }` |
| `DELETE /api/ascents/:id` | Delete an ascent |
| `GET /api/days/:date` | Every session on one date, with ascents (what a heatmap day opens) |

Request bodies are checked with the schemas in `packages/shared`. Errors are
`400` with `message: ["field: problem", ...]`; unknown or someone else's ids
are `404`.

Until accounts exist, every request belongs to one development user
(`DEV_USER_ID`, default `dev-user`).

Tests: `npm test` (unit) and `npm run test:e2e` (the whole API against a
real MongoDB started in memory; the first run downloads it, ~60 MB).
