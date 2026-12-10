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

- Grade pyramid, hardest send per discipline, climbing days per month,
  progress over time.
- Import and export of the logbook (CSV/JSON).

## Data model (first draft)

- `User`: id, name, preferred grade systems, units, privacy defaults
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
