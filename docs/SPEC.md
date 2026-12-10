# ClimbingHub product spec

## 1. Activity heatmap (GitHub-style)

- 52-week × 7-day grid of the past year; one cell = one day.
- Colour intensity = how much was climbed that day. Default metric: number of
  climbs. Possible later: hardest grade, total points.
- Header: "N climbing days in the last year". Year selector. Legend from
  "Less" to "More".
- Hover or tap a cell: tooltip with date, number of climbs and hardest grade.
- Click a cell: open that day's session detail.

## 2. Session detail (one day)

- Date, location (area, crag or gym), duration, conditions (optional), notes.
- List of climbs, e.g. "7 boulders: 7c, 6c+, 6c, 6b+, ...".
- Summary: total climbs, hardest send, small grade-distribution chart.
- A day can hold more than one session (e.g. morning at the gym, evening
  outdoors).

## 3. Climb entry

- Discipline: boulder | sport | trad | indoor.
- Grade systems:
  - Boulder: Fontainebleau (4 … 9A, with + grades) and V-scale (VB … V17)
  - Routes: French sport (4a … 9c) and YDS (5.6 … 5.15d)
  - Stored as original grade + system + normalised difficulty value.
  - User picks a preferred display system.
- Ascent style: flash, onsight, redpoint, repeat, attempt/project.
  Number of attempts.
- Grade opinion (soft / fair / hard); 1–5 star rating.
- Description: beta, holds, style tags (crimpy, slopey, overhang, slab, ...).
- Photos: several per climb. Compressed on the client, with thumbnails.
  GPS read from EXIF when present.

## 4. Locations and maps

- Hierarchy: Area → Crag/Sector → Boulder/Wall → Problem/Route.
- Place a pin by device GPS, by tapping the map, or from photo EXIF. Pins can
  be dragged by hand; show the GPS accuracy radius.
- Layers: satellite (needed to spot single boulders), terrain/topo, standard.
- Offline map regions for crags with no signal.
- "Navigate to crag" opens Google Maps or Apple Maps.
- Visibility per location: private / friends / public. Sensitive-access areas
  never expose coordinates.
- Note: accuracy is limited by the phone's GPS (about 3–10 m, worse under
  trees or cliffs), not by the map provider. Manual pin adjustment on
  satellite imagery is what makes boulder-level accuracy possible.

## 5. Profile and statistics

- Profile picture (see 5.1), name, home crag or gym.
- Top 6 hardest sends, pinned to the profile (see 5.2).
- Achievements: earned badges (see 5.3).
- Grade pyramid, hardest send per discipline, climbing days per month,
  progress over time.
- Import and export of the logbook (CSV/JSON).

### 5.1 Profile picture

- Upload from the gallery or camera, crop to a square.
- Stored at about 512 px plus a small thumbnail.
- All EXIF data, including GPS, is always stripped: avatars are public.
- Uses the same upload pipeline as climb photos.

### 5.2 Top 6 hardest sends

- Default: automatic. The 6 hardest *sends* by normalised difficulty.
  Attempts and unsent projects never count.
- Manual: the user can pin up to 6 climbs of their choice and reorder them.
  Unpinning everything goes back to automatic.
- Optional split: separate top 6 for boulders and for routes.
- Each card: climb name, grade (in the user's display system), style
  (e.g. flash), date, crag, photo thumbnail. Tapping opens the climb.
- Ties at the same difficulty: the earlier send ranks first.

### 5.3 Achievements and badges

- Each badge is a rule: a pure function in `packages/shared` that reads the
  logbook and returns whether the badge is earned (plus progress, e.g.
  "4 of 7 days"). Test first.
- Badges are worked out from the whole logbook, so old climbs count too
  (badges can be earned retroactively, e.g. after an import).
- Badges are funny and original. First set:
  - First Chalk: log your first session
  - Rest day? Never heard of it: climb 7 days in a row
  - Project Slayer: send a climb after 20 or more attempts
  - Sandbag Detector: rate 10 climbs as "hard for the grade"
  - Crag Hopper: climb at 5 different crags
  - Weekend Warrior: climb on both Saturday and Sunday, 4 weekends running
  - Flash Mob: flash 10 problems
- A badge shows its name, a short funny description, the date earned and
  its progress while still locked.
- Artwork later; emoji or simple icons until then.
- Badge rules depend only on data the logbook already stores: dates,
  attempts, style, grade opinion, location. New badges must not need new
  fields unless the spec is updated.

## Data model (first draft)

- `User`: id, name, avatar (storage keys), preferred grade systems, units,
  privacy defaults, pinned climb ids (max 6, ordered; empty = automatic)
- `Achievement`: userId, badgeId, earnedAt (badge definitions live in code,
  in `packages/shared`, not in the database)
- `Location`: id, parentId, type (area | crag | sector | boulder | wall | gym),
  name, GeoJSON point, accuracy (m), visibility, sensitive flag
- `Session`: id, userId, date (local), timezone, locationId, duration,
  conditions, notes
- `Climb`: id, sessionId, userId, locationId, name, discipline, grade,
  gradeSystem, difficulty (normalised), style, attempts, gradeOpinion,
  rating, tags, description
- `Photo`: id, climbId, storage key, thumbnail key, width, height, EXIF GPS
  (kept private), takenAt

## Out of scope for the MVP

Friends and feed, shared crag database and topo drawings, gym QR
integrations, training plans, wearable integration.
