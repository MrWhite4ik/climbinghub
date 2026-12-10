# ClimbingHub

A climbing logbook with a GitHub-style heatmap of climbing days. Click a day
to see every boulder and route from that session, with grades, photos, beta
and exact locations on a satellite map.

Status: early development (phase 1 of `docs/ROADMAP.md`).

## Getting started

Needs Node 22 and Docker.

```bash
npm install
npm run db:up        # MongoDB in Docker
npm run dev:api      # API on http://localhost:3000/api
npm run dev:mobile   # app on http://localhost:4200
```

Or run MongoDB and the API both in Docker: `docker compose up -d --build`.

Sample data: `npm run seed` (API running) adds a few sample sessions;
`npm run db:reset` empties the local database. API endpoints:
`apps/api/README.md`.

Checks: `npm run lint`, `npm test`, `npm run build`, and
`npm run test:browser` (or `test:browser:docker` where Chromium's system
libraries are missing, e.g. WSL).

## Configuration

The API reads environment variables. All have local defaults.

| Variable | Default |
|---|---|
| `PORT` | `3000` |
| `MONGODB_URI` | `mongodb://localhost:27017/climbinghub` |
| `CORS_ORIGINS` | `http://localhost:4200` (comma-separated list) |
| `APP_VERSION` | `dev` |
| `DEV_USER_ID` | `dev-user` (owner of all data until accounts exist) |

## Project layout

- `apps/mobile`: Ionic + Angular app (web, later iOS and Android)
- `apps/api`: NestJS API
- `packages/shared`: types and domain logic used by both

## Docs

- `docs/ROADMAP.md`: phases and progress
- `docs/SPEC.md`: features and data model
- `docs/DECISIONS.md`: technical decisions
- `docs/MARKET.md`: similar apps

## License

MIT. See `LICENSE`.
