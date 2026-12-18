# Roadmap

Phases are not done strictly in number order. Current order: 5 (maps,
hierarchy, boulder pages) → 4 (photos and beta videos) → 6 (accounts and
comments).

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

## Phase 4: Photos and beta videos
- [ ] Choose and add a local S3 emulator to Docker Compose
- [ ] Pre-signed uploads (local emulator, S3 later)
- [ ] Client compression and thumbnails
- [ ] EXIF GPS reading; EXIF stripping for shared photos
- [ ] Photos on boulders and climbs, not only on ascents (see `SPEC.md` §4.1)
- [ ] A photo is never more visible than its boulder's pin
- [ ] Beta videos, step 1: links (YouTube, Instagram, Vimeo)
- [ ] Beta videos, step 2: short clip uploads (up to 60 s, compressed on the phone)

## Phase 5: Locations and maps
- [x] Map provider chosen: MapLibre + MapTiler satellite (see `DECISIONS.md`)
- [x] Pin a location: API with `PinVisibilityPolicy` (public by default),
  satellite map, GPS averaging
- [x] Location hierarchy: area › crag › sector › boulder/wall, inherited
  visibility, boulders in the climb form, own icons per kind of place
- [x] Map markers: tidy overlapping markers (hide the smaller place's name
  when two collide; fold a smaller marker sitting on a bigger one into a
  "+n" count)
- [x] Add sectors and crags from the app: "add inside" offers every kind
  of place allowed there (area → crag/area, crag → sector/boulder/wall)
- [ ] A new boulder can't be saved on its crag's spot unmoved: require a
  move or GPS when the editor starts on the parent's pin
- [ ] Pin from photo EXIF (with phase 4)
- [ ] Boulder page: its pin, its problems, and (with phase 4) its photos
- [ ] Average star rating on each climb, from climbers' own ascents (one
  rating per climber who logged it)
- [x] Satellite layer, pin placed under a fixed crosshair (the map moves),
  accuracy circle
- [ ] "Near me" search (2dsphere)
- [ ] Offline map regions (OpenStreetMap topo; satellite stays online only)

## Phase 6: Accounts
- [ ] Email + Google + Apple sign-in
- [ ] Privacy settings and visibility rules
- [ ] Grade votes from other climbers feed the consensus grade
- [ ] Profile picture: upload, square crop, resize, EXIF stripped
- [ ] Edit profile: name, username, picture, bio, home crag, activity
  visibility (public / crew / only me)
- [ ] Crew: invite, accept, leave; crew count and list on the profile
- [ ] Feed: crew sessions and sends, plus a Discover tab of public sends
- [ ] Fist bumps 👊 on sessions and sends
- [ ] Comments on climbs: write, edit and delete your own
- [ ] User content safety (App Store guideline 1.2): report, block, text
  filter, published contact, hide reported content after review

## Phase 7: Offline-first
- [ ] Local storage of sessions logged without signal
- [ ] Sync and conflict handling

## Phase 8: Profile, statistics and achievements
- [ ] Profile page layout (left column, tier ring + badges card, heatmap,
  Recent sends / Projects / Top 6 tabs; see `SPEC.md` §5)
- [ ] Difficulty tiers Easy / Medium / Hard / GOAT (shared logic, test
  first) and the tier ring
- [ ] GOAT climbers' names in red
- [ ] Style tags on climbs from climbers' votes (crimpy, slab, overhang, ...)
- [ ] Top 6 hardest sends: automatic ranking (shared logic, test first)
- [ ] Top 6: manual pin and reorder
- [ ] Badge rules engine in `packages/shared` (test first) + first badge set
- [ ] Style badges (Iron Finger, Gecko, Spider) and badge levels (I, II, III)
- [ ] Badges on the profile: earned, locked with progress
- [ ] Grade pyramid, progress charts
- [ ] CSV/JSON import and export (badges recalculate after import)

## Phase 9: Store release
- [ ] Capacitor iOS and Android builds
- [ ] Privacy policy, store listings, screenshots
- [ ] Hosting on AWS (API, database, S3 + CloudFront)

## Later
Topo drawings, gym integrations.

- [ ] Heatmap day types: rest, stabilisation/stretching and recovery days in
  their own colours next to green climbing days (see `SPEC.md` §1)
- [x] Kilter Board import from BoardLib's CSV, no duplicates on re-import
  (see `SPEC.md` §6.1–6.2)
- [ ] Tension and MoonBoard imports
- [ ] Board live sync, only via an official API or partnership
