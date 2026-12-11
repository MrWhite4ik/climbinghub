# ClimbingHub product spec

## 1. Activity heatmap (GitHub-style)

- 52-week × 7-day grid of the past year; one cell = one day.
- Colour intensity = how much was climbed that day. Default metric: number of
  climbs. Possible later: hardest grade, total points.
- Header: "N climbing days in the last year". Year selector. Legend from
  "Less" to "More".
- Hover or tap a cell: tooltip with date, number of climbs and hardest grade.
- Click a cell: open that day's session detail.

### Planned later: other day types on the heatmap (idea, not scheduled)

- Besides climbing days (green, as on GitHub), the user can mark other kinds
  of days, each with its own colour, so the heatmap shows the whole training
  picture, not only climbing:
  - **Rest day**: full rest.
  - **Stabilisation / stretching day**: mobility, core, antagonist work.
  - **Recovery day**: light activity, e.g. after an injury or a hard trip.
- Climbing days keep the green intensity scale; other day types use one flat
  colour each (no intensity). Colours to be chosen later; they must stay
  readable in light and dark mode and not rely on colour alone (legend,
  tooltip text).
- Open questions: can a day be both climbing and stretching? Quick
  "mark as rest" from the heatmap, or only from a day form? Do rest days
  count for streak badges?

## 2. Session detail (one day)

- Date, location (area, crag or gym), duration, conditions (optional), notes.
- List of ascents, e.g. "7 boulders: 7C, 6C+, 6C, 6B+, ...".
- Summary: total climbs, hardest send, small grade-distribution chart.
- A day can hold more than one session (e.g. morning at the gym, evening
  outdoors).

## 3. Logging a climb

A **climb** is the boulder or route itself: it exists once and is shared by
everyone who climbs it. An **ascent** is one person's log of a climb on one
day. Splitting the two is what makes consensus grades possible (3.1).

- Pick an existing climb at the location, or create one: name, discipline,
  original grade (from the guidebook or the setter).
- Discipline: boulder | sport | trad | top-rope. Setting: indoor | outdoor.
- Grades:
  - Boulder: Font (3 … 9A) and V-scale (VB … V17)
  - Routes: French (4a … 9c) and YDS (5.5 … 5.15d)
  - Typed freely: case and spaces don't matter, so "7c+" for a boulder is
    Font 7C+. Slash grades between neighbouring grades work too: "6C/6C+",
    "V4/5", "5.11a/b".
  - Stored exactly as entered (grade + scale), plus a difficulty number
    used for sorting and comparing. Tables: `docs/DECISIONS.md`.
  - Each user picks a display scale per family (Font or V, French or YDS);
    every grade is shown in it. Defaults: Font and French.
- Ascent style: flash, onsight, redpoint, repeat, attempt/project.
  Number of attempts.
- Suggested grade (optional, sends only): the climber's own grade vote,
  see 3.1. Rating: 1–5 stars.
- Description: beta, holds, style tags (crimpy, slopey, overhang, slab, ...).
- Photos: several per ascent. Compressed on the client, with thumbnails.
  GPS read from EXIF when present.

### 3.1 Consensus grading

- Everyone who sent a climb may suggest a grade: one vote per person, which
  they can change later. Attempts don't vote.
- Once at least 3 people have voted, the climb shows the **median** of the
  votes. Until then it shows the original grade.
- When the median falls exactly between two grades, both are shown:
  "6C/6C+". One wild vote barely moves the median.
- Tapping the grade shows the breakdown in the viewer's scale, e.g.
  "6C: 4 · 6C/6C+: 1 · 6C+: 4 · 7A: 1 (10 climbers)".
- Gyms: the setter's grade stays official; the consensus is shown next to
  it ("climbers say 6C+").
- "Hard for the grade" means your suggestion is harder than the consensus.
- Other people's votes need accounts and a shared climb database (phase 6
  and later). Until then only your own vote exists, but the data model and
  the calculation are ready from phase 2.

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

- Default: automatic. The 6 hardest *sends*, ranked by the climb's grade as
  shown (the consensus once there is one). Attempts and unsent projects
  never count.
- Manual: the user can pin up to 6 of their sends and reorder them.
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
  - Sandbag Detector: suggest a harder grade than the consensus on 10 climbs
  - Crag Hopper: climb at 5 different crags
  - Weekend Warrior: climb on both Saturday and Sunday, 4 weekends running
  - Flash Mob: flash 10 problems
- A badge shows its name, a short funny description, the date earned and
  its progress while still locked.
- Artwork later; emoji or simple icons until then.
- Badge rules depend only on data the logbook already stores: dates,
  attempts, style, grade suggestions, location. New badges must not need new
  fields unless the spec is updated.

## Data model (first draft)

- `User`: id, name, avatar (storage keys), preferred grade systems, units,
  privacy defaults, pinned ascent ids (max 6, ordered; empty = automatic)
- `Achievement`: userId, badgeId, earnedAt (badge definitions live in code,
  in `packages/shared`, not in the database)
- `Location`: id, parentId, type (area | crag | sector | boulder | wall | gym),
  name, GeoJSON point, accuracy (m), visibility, sensitive flag
- `Session`: id, userId, date (local), timezone, locationId, duration,
  conditions, notes
- `Climb` (shared): id, locationId, name, discipline, setting, original
  grade + grade system + difficulty, createdBy. Consensus is calculated
  from its ascents' suggested grades (may be cached on the climb).
- `Ascent` (personal): id, userId, climbId, sessionId, style, attempts,
  suggested grade + grade system + difficulty (optional, sends only),
  rating, tags, description
- `Photo`: id, ascentId, storage key, thumbnail key, width, height, EXIF GPS
  (kept private), takenAt

## Out of scope for the MVP

Friends and feed, shared crag database and topo drawings, gym QR
integrations, training plans, wearable integration.
