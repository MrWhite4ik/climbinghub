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

## Stack (planned)

- App: Angular + Ionic + Capacitor (one codebase → web, iOS, Android)
- API: Node.js + NestJS, TypeScript (strict) end to end
- DB: MongoDB, with 2dsphere indexes for location queries
- Images: S3 (pre-signed uploads) + CloudFront; MinIO locally
- Local dev: Docker Compose (api, mongo, minio)
- Tests: unit tests for all domain logic; e2e tests for the main flows

## Planned layout

- `apps/mobile/`: Ionic Angular app (web + native)
- `apps/api/`: NestJS API
- `packages/shared/`: types and pure domain logic shared by app and API
  (grade systems and conversion, heatmap aggregation, validation). No
  framework imports. Fully unit-tested.

## Rules

- Grades: store a normalised internal difficulty value next to the original
  grade and grade system. Never compare grade strings directly; always use
  `packages/shared` grade logic.
- Dates: a session belongs to the local calendar day where it happened.
  Store the timezone with the session so the heatmap never shifts days.
- Locations: coordinates are private by default. Strip EXIF data from any
  photo that is shared publicly. Support "sensitive access" areas whose
  coordinates are never exposed.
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
