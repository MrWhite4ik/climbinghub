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
- **Grade tables** (2026-12-10). The source of truth is
  `packages/shared/src/grades/tables.ts`, covered by tests.
  - Boulders, Font ↔ V: 3 = VB, 4 and 4+ = V0, 5 = V1, 5+ = V2,
    6A/6A+ = V3, 6B/6B+ = V4, 6C/6C+ = V5, 7A = V6, 7A+ = V7, 7B/7B+ = V8,
    7C = V9, 7C+ = V10, 8A = V11, 8A+ = V12, 8B = V13, 8B+ = V14, 8C = V15,
    8C+ = V16, 9A = V17.
  - Routes, French ↔ YDS: 4a = 5.5, 4b = 5.6, 4c = 5.7, 5a/5b = 5.8,
    5c = 5.9, 6a = 5.10a, 6a+ = 5.10b, 6b = 5.10c, 6b+ = 5.10d,
    6c = 5.11a/b, 6c+ = 5.11c, 7a = 5.11d, 7a+ = 5.12a, 7b = 5.12b,
    7b+ = 5.12c, 7c = 5.12d, 7c+ = 5.13a, 8a = 5.13b, … 9c = 5.15d.
  - Difficulty numbers: steps of 10 on the finer scale (Font, French).
    A V grade covering two Font grades sits halfway (V8 = 135, between
    7B = 130 and 7B+ = 140); YDS 5.11a and 5.11b share 100.
  - One table for everyone; no alternative tables, so rankings and top 6
    lists never differ between users.
  - Display: the nearest grade, or a slash grade ("7B/7B+") when a value is
    exactly halfway.
- **Consensus grading** (2026-12-10). Median of the suggested grades of
  everyone who sent the climb (one vote each), shown once there are at
  least 3 votes; the original grade before that. Gyms keep the setter's
  grade as official. Needs the shared `Climb` / personal `Ascent` split in
  the data model.
- **Locations are name-only until the maps** (2026-12-10). A location is
  a name and a type (crag or gym); coordinates are added in phase 5, so
  existing locations get pinned rather than re-entered. (Types and
  nesting: see "Location hierarchy".)
- **Climb identity** (2026-12-10). A climb is unique by location +
  discipline + name, ignoring case and extra spaces (enforced by a unique
  index). Logging a "new" climb that already exists reuses it and keeps its
  original grade.
- **Validation lives in `packages/shared`** (2026-12-10). Zod schemas,
  used by the API through Nest's `StandardSchemaValidationPipe`, and
  available to the app's forms.
- **API tests use a real MongoDB in memory** (2026-12-10), the same
  version as Docker, instead of mocks: queries and indexes are tested too.
- **Browser tests use the real API** (2026-12-10) with MongoDB in memory,
  not a fake API: they test the whole chain and need no copy of API logic.
- **Form rules come from `packages/shared`** (2026-12-10). The climb form
  checks the same `checkAscentRules` and grade validation as the API, so
  problems show before saving.
- **Heatmap data** (2026-12-14). `GET /api/heatmap?from=&to=` returns
  only days with at least one climb (all sessions of a local date merged)
  plus totals; the app fills in the empty days. The app sends the range,
  worked out from the user's local date, so the server never guesses
  "today". At most 371 days (53 weeks). Logic in `packages/shared/src/heatmap`.
- **Heatmap intensity is relative** (2026-12-14). Levels 0–4: 0 = no
  climbs, then four equal steps up to the busiest day in the range shown
  (`intensityLevel`). Any climbing day is at least level 1. Chosen over
  fixed steps so a climber with few, hard climbs a day still gets a full
  scale.
- **Design system** (2026-12-14). Calm and data first: neutral greys plus
  one brand colour, the heatmap's deep green (`#1d7538`, dark mode
  `#45c06c`), every text colour at least 4.5:1. Inter, self-hosted through
  `@fontsource-variable/inter` (no font CDN). Ionic's iOS style on every
  platform (`provideIonicAngular({ mode: 'ios' })`) for one look on
  Android and iOS: sentence case, pill segments, inset lists, sheet
  modals. Tokens (`--ch-*`: spacing on a 4 px grid, type scale, radii,
  surfaces) live in `src/theme/variables.scss`; shared building blocks
  (`.ch-page`, `.ch-card`, `.ch-list`, `.ch-stats`, `.ch-form`,
  `.ch-empty`, `.grade-badge`) in `src/global.scss`. Content sits in a
  centred column (720 px, the Log page 960 px for a full heatmap year).
  The server status shows only when the server is down.
- **Heatmap look and behaviour** (2026-12-14). Weeks run Monday to Sunday.
  Periods: the last 12 months (default) or a calendar year back to the
  first session. Days after today can't be chosen. Greens are an ordinal
  one-hue scale checked with a palette validator, with separate steps for
  dark mode (light `#66bd78 #389a51 #1d7538 #0d4f24`, dark `#14652f
  #22924a #45c06c #8aeaa5`, no climbing `#ebedf0` / `#24282d`). It is an
  ARIA grid (seven weekday rows) with a roving tabindex: arrow keys move
  by day and week, Home/End jump to the ends, Enter/Space select, and
  every day has a spoken label, so colour is never the only cue. Opening a day
  goes straight to its session when it has one (the Log page already has
  every session, so no extra request), otherwise to a day view; climbing
  days say "Press Enter to open." to screen readers.
- **Settings are stored per user on the server** (2026-12-14). Grade
  scales (Font or V, French or YDS) live in a `user_settings` document per
  `userId`, read and changed through `GET`/`PATCH /api/me/settings`, so they
  follow the user across devices. Only changed fields are stored; the rest
  come from `DEFAULT_SETTINGS` in `packages/shared`. The app loads them in
  the background at start-up and keeps the defaults if the API is offline.
  The browser test that changes them runs after all others, because every
  browser test shares the one development user.
- **Board logbooks are imported from files** (2026-12-14). No board app
  has a public API. Unofficial sync APIs (as BoardLib and Boardsesh use)
  are rejected for the public app: we'd have to store other apps'
  passwords, the APIs are undocumented, and they may break the board
  makers' terms. The climber exports a CSV (BoardLib) and uploads it.
- **Board data model** (2026-12-14). A training board is a location of
  type `board` (indoor), shared like crags and gyms ("Kilter Board"). The
  wall angle is on the climb, because the same problem at another angle
  is another climb with another grade; it is part of the climb's identity
  key (`nameKey` "pebble pusher@40", so the unique index is unchanged).
  Imported ascents carry an `importKey` (source + angle + name + logged
  time), unique per user, so importing a file again adds only new entries.
  An import makes one session per day at the board.
- **Kilter import rules** (2026-12-14), from a real export: Kilter first;
  ascent style comes from the tries (1-try send = flash; tries in the
  Kilter app are trusted), not from BoardLib's `is_repeat`; `6B+/V4`
  grades keep the Font part; two sends of the same climb within 2 minutes
  are one send. Details in `SPEC.md` §6.1.
- **Maps: MapLibre GL JS + MapTiler satellite** (2026-12-15). The map
  library is MapLibre GL JS (BSD-3, no provider lock-in); satellite tiles
  come from MapTiler Cloud (`satellite-v2`, down to zoom 22). Compared side
  by side with Google Maps satellite in Fontainebleau and in Georgia:
  single boulders, paths and shadows are visible at zoom 18–20 in both
  places. The satellite source is one setting, so Google (Map Tiles API) or
  Mapbox can replace it where their imagery is better. MapTiler's free plan
  covers development (its terms allow R&D for a commercial product); the
  public app needs the Flex plan (USD 30/month, 25k sessions) or above. Keys
  are restricted to the app's origins (format `host:port`, no scheme).
  - Rejected: Google's Capacitor plugin (only Google's own layers, no
    offline, billing account needed even to test), Mapbox (offline only
    through its native SDKs, no maintained Capacitor plugin with offline),
    Esri World Imagery (offline only inside Esri software, paid
    subscription).
  - Offline: no provider allows storing satellite tiles for offline use
    under its standard terms (MapTiler: only a temporary per-user cache,
    bulk download not allowed; Google: no caching; Mapbox: native SDKs
    only). Offline regions will therefore use an OpenStreetMap-based topo
    map (ODbL data, may be stored on the device; source still to choose).
    Pins work without signal by GPS and are fine-tuned on satellite later.
    Offline satellite only with a written agreement from MapTiler, once
    there are users.
  - Boulder-level pins come from the app, not only the imagery: GPS
    readings averaged over 20–30 s, placement under a fixed crosshair at
    the highest zoom, and the accuracy circle shown.
- **GPS accuracy is a 95% radius** (2026-12-16). Every `accuracyM` in
  the app, API and database is a radius in metres at 95% confidence, the
  W3C Geolocation convention the browser uses. Sources with another level
  are converted where they enter the app (Android reports 68%: about
  ×1.6). `averageFixes()` in `packages/shared` combines 20–30 s of
  readings: drops jumps (more than 3× the median accuracy from the median
  position), weights by 1 / accuracy², and reports the accuracy as the
  larger of the best single reading and the 2DRMS spread. It never shrinks
  with the number of readings, because GPS errors over half a minute are
  correlated.
- **Pin visibility** (2026-12-16). Places are shared, so pins are
  **public by default**; the creator can choose crew-only or private (a
  secret spot), and can flag a sensitive-access area (landowner or nesting
  bans), whose coordinates are never shown to anyone else.
  `canSeeCoordinates()` in `packages/shared` is the one rule: the person
  who placed a pin always sees it; anyone else only sees public pins that
  are not sensitive (crew-only stays hidden until crews exist). Every
  query that uses coordinates applies the rule inside the database query,
  not afterwards: a distance search that ranks hidden pins and only hides
  their coordinates would still give them away (search from a few points
  and compare the order). Coordinates are stored as GeoJSON
  `[longitude, latitude]`, rounded to 7 decimals (about 1 cm).
- **Design approach** (2026-12-16). Use a design pattern where the
  problem calls for it, name it in the code, and say why in its doc
  comment. Stateless calculations stay pure functions in
  `packages/shared` (grades, heatmap, GPS averaging): data in, result
  out, no class around them. Classes and patterns go where there is state,
  more than one implementation, or one rule needed in several forms:
  Adapter for platform services (GPS on web vs. Capacitor), Strategy for
  swappable providers (map tiles, board imports), Specification / Policy
  for rules that are both a check and a database filter (pin visibility,
  later badges), and NestJS dependency injection for services.
- **Activity is public by default** (2026-12-16). A climber's sessions,
  sends and profile stats are visible to everyone unless they choose crew
  only or only me in their settings. This is separate from place
  visibility. The feed shows the date and crag, never the time of day or
  a live location.
- **Community names** (2026-12-16). Mutual connections (invite → accept)
  are a climber's **Crew** ("15 crew"); there are no followers. The like on
  a session or send is a **Fist bump 👊**.
- **Difficulty tiers** (2026-12-16). Sends are counted in four tiers by the
  grade's difficulty number in its own family (Font for boulders, French
  for routes; V and YDS map through the grade tables): **Easy** below
  6a/6A, **Medium** 6a–6c+, **Hard** 7a–7c+, **GOAT** 8a/8A and harder. A
  climber with a GOAT send gets a red name. Tiers use the climb's grade as
  shown (the consensus once there is one), never the climber's own vote,
  so nobody turns red by logging their own 8A.
- **Location hierarchy** (2026-12-16). Area → Crag → (Sector) →
  Boulder/Wall, plus top-level Gym and Board. Allowed parents are one
  table in `packages/shared`: an area sits under nothing or an area; a
  crag under nothing or an area; a sector under a crag; a boulder or wall
  under a crag or sector; gyms and boards at the top. At most 6 levels.
  Names are unique among siblings (case and spaces ignored), not at the
  top level. Stored as an **array of ancestors** (`parentId` +
  `ancestors`, root first), so a whole subtree is one indexed query.
  - Sessions are at a venue (area, crag, sector, gym, board). A climb
    belongs to its boulder or wall when known, otherwise its crag or
    sector, and may be logged in any session at that place or above it.
    Climb identity stays place + discipline + name. Picking the boulder is
    optional when logging.
  - Visibility and the sensitive flag belong to the place, not its pin,
    and are inherited: the most restrictive of the place and its
    ancestors wins (private > crew > public; sensitive if any is). Stored
    as effective values on each place, refreshed for the subtree when an
    ancestor changes, so `PinVisibilityPolicy` stays one indexed filter.
  - Any type but `board` can be pinned; a new place's pin editor opens
    on its parent's pin. A pin editor's "add inside" offers every kind of
    place the rules allow there (`childTypes()` in `packages/shared`):
    crags and areas in an area, sectors, boulders and walls in a crag
    (2026-12-18). Each type gets its own icon (our own simple SVGs)
    in lists and map markers.
  - Later: moving a place to another parent, moving a climb from its crag
    onto a boulder.
- **Overlapping map markers** (2026-12-18). Placed like map labels, after
  every move: greedily, biggest places first (area, crag, gym, board, then
  sector, then boulder and wall). A smaller place's name hides when it
  would touch anything already placed; a badge that would touch anything
  already placed folds into that marker, which shows "+n" and says so to
  screen readers, until zooming in pulls them apart. Two places of the same
  size fold too (the first listed wins). Bigger places are drawn on top.
  Measured on screen, logic in `marker-layout.logic.ts`. Rejected: number
  clusters (you no longer see which crag it is). After saving a pin the map
  opens close up on it (`/tabs/map?show=<id>`) instead of fitting every
  place.
- **No third-party telemetry** (2026-12-10). The Nest 12 template's
  `@nestjs/observe` (hosted telemetry) and `@nestjs/mau` (hosted deploys)
  were removed.

## Open

### Who can move a shared pin (blocks phase 6)
Pins are public by default, so each place has one shared pin, wiki-style.
For now only the location's creator (`createdBy`) can place or move it.
Still to settle before accounts: how other climbers suggest a better
position, and who accepts it (the creator, people who logged climbs
there, or moderators).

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

### Board logbook import: other boards
Kilter is done (see Settled). Not checked yet: Tension and MoonBoard
exports (BoardLib notes the MoonBoard web API is broken for some board
versions). Live sync only through an official API or partnership: ask
Kilter (its own company and app since March 2026), Aurora (Tension and
other Aurora boards) and Moon Climbing once there are real users.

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
