# @climbinghub/api

NestJS API for ClimbingHub. All routes are under `/api`.

Run it from the repository root (see the main README): `npm run db:up`, then
`npm run dev:api`.

| Endpoint | What it does |
|---|---|
| `GET /api/health` | API status and whether MongoDB answers (`ok` or `degraded`) |

Tests: `npm test` (unit) and `npm run test:e2e` (HTTP, with a fake database).
