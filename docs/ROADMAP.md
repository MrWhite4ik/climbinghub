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
- [ ] Grade systems + conversion table in `packages/shared` (test first)
- [ ] Sessions and climbs: API + database
- [ ] Log-a-session flow and session detail screen
- [ ] Temporary single dev user (real auth in phase 6)

## Phase 3: Heatmap
- [ ] Per-day aggregation (shared logic + API endpoint)
- [ ] Heatmap component: year selector, legend, tooltips
- [ ] Click a day → session detail
- [ ] Keyboard and screen-reader support

## Phase 4: Photos
- [ ] Choose and add a local S3 emulator to Docker Compose
- [ ] Pre-signed uploads (local emulator, S3 later)
- [ ] Client compression and thumbnails
- [ ] EXIF GPS reading; EXIF stripping for shared photos

## Phase 5: Locations and maps
- [ ] Map provider chosen (see `DECISIONS.md`)
- [ ] Location hierarchy; pin by GPS, map tap or photo EXIF
- [ ] Satellite layer, draggable pin, accuracy circle
- [ ] "Near me" search (2dsphere)
- [ ] Offline map regions

## Phase 6: Accounts
- [ ] Email + Google + Apple sign-in
- [ ] Privacy settings and visibility rules

## Phase 7: Offline-first
- [ ] Local storage of sessions logged without signal
- [ ] Sync and conflict handling

## Phase 8: Statistics and data
- [ ] Grade pyramid, progress charts
- [ ] CSV/JSON import and export

## Phase 9: Store release
- [ ] Capacitor iOS and Android builds
- [ ] Privacy policy, store listings, screenshots
- [ ] Hosting on AWS (API, database, S3 + CloudFront)

## Later
Friends and feed, shared crag database, topo drawings, gym integrations.
