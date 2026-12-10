# Decisions

## Settled

- **App framework: Angular + Ionic + Capacitor.** One codebase for web, iOS
  and Android, and it matches existing Angular experience.
- **API: NestJS on Node.js.** Its structure (modules, DI, decorators) is
  close to Angular's.
- **Database: MongoDB.** Flexible documents, plus 2dsphere indexes for
  location queries.
- **Images: S3 + CloudFront** in production.
- **Workspace tooling: npm workspaces** (2026-12-10). Simple and already
  known; Nx can be added later if builds get slow.
- **API starts only once MongoDB is reachable** (2026-12-10). Nest retries
  the connection at startup; Compose waits for Mongo's healthcheck. If Mongo
  drops later, `/api/health` reports `degraded` and the driver reconnects
  by itself. (Mongoose's lazy mode was rejected: it never retries a failed
  first connection.)
- **No third-party telemetry** (2026-12-10). The Nest 12 template's
  `@nestjs/observe` (hosted telemetry) and `@nestjs/mau` (hosted deploys)
  were removed.

## Open

### Map provider (blocks phase 5)
Options: Mapbox, Google Maps Platform, MapLibre + OpenStreetMap/satellite
tiles. Compare: satellite quality in climbing areas, offline support, cost
at scale, Capacitor support, licence terms for caching tiles.

### Local S3 emulator (blocks phase 4)
MinIO no longer publishes its Docker image (`minio/minio` is gone from
Docker Hub as of December 2026). Leading candidate: SeaweedFS (Apache-2.0,
image updated weekly, S3 API). Others: Garage, Adobe S3Mock.

### App ID (blocks phase 9)
`apps/mobile/capacitor.config.ts` uses the placeholder `app.climbinghub.dev`.
The final ID must be chosen before the first store upload and can't change
afterwards.

### Auth provider (blocks phase 6)
Options: AWS Cognito, Firebase Auth, own JWT auth in NestJS. Apple sign-in is
required on iOS if other social logins are offered.

### Grade conversion table (blocks phase 2)
Font ↔ V-scale and French ↔ YDS have no single official table. Pick one
widely used source and document it here.

### API hosting (blocks phase 9)
Options: ECS Fargate, App Runner, Lambda; MongoDB Atlas vs. DocumentDB.

## Known issues

- `npm audit` reports `tar` (high) through `@capacitor/cli`. The CLI only
  unpacks its own bundled templates, which are trusted, so these advisories
  don't apply in practice. The fix needs tar 8, which Capacitor 9 doesn't
  support yet; recheck when Capacitor updates.
- `minimatch` is forced to `^11.0.12` with a root `overrides` entry, because
  `@nestjs/cli` pins a vulnerable 11.0.9. Remove the override once the Nest
  CLI updates.
