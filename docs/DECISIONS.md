# Decisions

## Settled

- **App framework: Angular + Ionic + Capacitor.** One codebase for web, iOS
  and Android, and it matches existing Angular experience.
- **API: NestJS on Node.js.** Its structure (modules, DI, decorators) is
  close to Angular's.
- **Database: MongoDB.** Flexible documents, plus 2dsphere indexes for
  location queries.
- **Images: S3 + CloudFront**, with MinIO as the local stand-in.

## Open

### Map provider (blocks phase 5)
Options: Mapbox, Google Maps Platform, MapLibre + OpenStreetMap/satellite
tiles. Compare: satellite quality in climbing areas, offline support, cost
at scale, Capacitor support, licence terms for caching tiles.

### Workspace tooling (blocks phase 1)
Options: npm workspaces (simple) or Nx (strong Angular/Nest support, more to
learn). Leaning towards npm workspaces to start.

### Auth provider (blocks phase 6)
Options: AWS Cognito, Firebase Auth, own JWT auth in NestJS. Apple sign-in is
required on iOS if other social logins are offered.

### Grade conversion table (blocks phase 2)
Font ↔ V-scale and French ↔ YDS have no single official table. Pick one
widely used source and document it here.

### API hosting (blocks phase 9)
Options: ECS Fargate, App Runner, Lambda; MongoDB Atlas vs. DocumentDB.
