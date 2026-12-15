# Roadmap

## Phase 0: Project setup
- [x] Project folder, docs, CLAUDE.md, git repo
- [x] Settle the open decisions in `DECISIONS.md` that block phase 1
- [x] Public GitHub repo (MIT) on the personal account

## Phase 1: Foundation
- [x] Workspace scaffold: `apps/mobile`, `apps/api`, `packages/shared`
- [x] Docker Compose: mongo, api (S3 emulator moved to phase 4)
- [x] API health endpoint; app shell with tab navigation
- [x] Lint, format and test scripts; CI on GitHub Actions

## Phase 2: Core logging
- [x] Grade systems + conversion table in `packages/shared` (test first)
- [x] Consensus grade calculation in `packages/shared` (test first)
- [x] Climbs (shared) and ascents (personal): API + database
- [x] Sessions: API + database (list, day view, delete)
- [x] Log-a-session flow and session detail screen
- [x] Display scale setting (Font or V, French or YDS)
- [x] Temporary single dev user (real auth in phase 6)
- [x] Edit sessions and ascents (PATCH)

## Phase 3: Heatmap
- [x] Per-day aggregation (shared logic + API endpoint)
- [x] Heatmap component: year selector, legend, tooltips
- [x] Click a day → session detail (several sessions → a day view)
- [x] Keyboard and screen-reader support

## Phase 4: Photos
- [ ] Choose and add a local S3 emulator to Docker Compose
- [ ] Pre-signed uploads (local emulator, S3 later)
- [ ] Client compression and thumbnails
- [ ] EXIF GPS reading; EXIF stripping for shared photos

## Phase 5: Locations and maps
- [x] Map provider chosen: MapLibre + MapTiler satellite (see `DECISIONS.md`)
- [ ] Location hierarchy; pin by GPS, map tap or photo EXIF
- [ ] Satellite layer, draggable pin, accuracy circle
- [ ] "Near me" search (2dsphere)
- [ ] Offline map regions (OpenStreetMap topo; satellite stays online only)

## Phase 6: Accounts
- [ ] Email + Google + Apple sign-in
- [ ] Privacy settings and visibility rules
- [ ] Grade votes from other climbers feed the consensus grade
- [ ] Profile picture: upload, square crop, resize, EXIF stripped

## Phase 7: Offline-first
- [ ] Local storage of sessions logged without signal
- [ ] Sync and conflict handling

## Phase 8: Profile, statistics and achievements
- [ ] Profile page layout
- [ ] Top 6 hardest sends: automatic ranking (shared logic, test first)
- [ ] Top 6: manual pin and reorder
- [ ] Badge rules engine in `packages/shared` (test first) + first badge set
- [ ] Badges on the profile: earned, locked with progress
- [ ] Grade pyramid, progress charts
- [ ] CSV/JSON import and export (badges recalculate after import)

## Phase 9: Store release
- [ ] Capacitor iOS and Android builds
- [ ] Privacy policy, store listings, screenshots
- [ ] Hosting on AWS (API, database, S3 + CloudFront)

## Later
Friends and feed, shared crag database, topo drawings, gym integrations.

- [ ] Heatmap day types: rest, stabilisation/stretching and recovery days in
  their own colours next to green climbing days (see `SPEC.md` §1)
- [x] Kilter Board import from BoardLib's CSV, no duplicates on re-import
  (see `SPEC.md` §6.1–6.2)
- [ ] Tension and MoonBoard imports
- [ ] Board live sync, only via an official API or partnership
