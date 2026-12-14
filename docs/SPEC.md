# ClimbingHub product spec

## 1. Activity heatmap (GitHub-style)

- 52-week × 7-day grid of the past year; one cell = one day.
- Colour intensity = how much was climbed that day. Default metric: number of
  climbs. Possible later: hardest grade, total points.
- Header: "N climbing days in the last year". Year selector. Legend from
  "Less" to "More".
- Hover or tap a cell: tooltip with date, number of climbs and hardest grade.
- Click a cell (or press Enter on it): open that day. One session opens
  directly; several open a day view (`/tabs/log/days/:date`) with the day's
  totals and its sessions. Days without climbing only show their tooltip.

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

## 6. Board climbing integrations (idea, not scheduled)

Training boards such as Kilter, Tension and MoonBoard have their own apps
where climbers log flashes and sends. Those sends should also show up in
ClimbingHub: on the heatmap, in the grade pyramid, in the top 6 and for
badges. Then the logbook shows all of someone's climbing, not just part of it.

### How the data gets in

- No board app offers a public API with account linking (checked
  2026-12-14), so there is no live sync for now.
- Kilter left Aurora Climbing for its own new app in March 2026 and shut
  down the old server. Only climbs logged in the new app (late March 2026
  onwards) can be exported; older Kilter logs are lost to us.
- **First step: file import.** The user exports their board logbook (for
  example with the open-source BoardLib tool, which writes CSV) and uploads
  the file. It reuses the CSV/JSON import from section 5.
- Re-importing the same file must not create duplicates: each imported
  ascent keeps its source and the board app's own id.
- **Never** ask for or store a user's password for another app. Unofficial
  APIs are fragile and may break the other app's terms.
- **Later:** a live sync, but only through an official API or partnership
  (to be requested from the board makers once there are real users).

### What a board climb looks like

- Location: a board belongs to a gym or a home wall, like any other indoor
  location. No GPS pin is needed.
- Board details: board (Kilter, Tension, MoonBoard, ...), layout or hold
  set (e.g. MoonBoard 2016 / 2019 / 2024), angle in degrees.
- Climb: problem name and setter from the board app; the grade as the
  board app gives it (stored as entered, like every grade).
- The same problem at another angle is a different climb on Kilter-style
  boards (its grade changes with the angle).
- Ascent: date, style (flash or send; board apps don't log onsights),
  attempts, the user's grade vote and rating when the export has them.

### 6.1 Kilter import (checked against a real export, 2026-12-14)

Kilter comes first. The file is BoardLib's logbook CSV (`boardlib logbook
kilter`, version 0.16.0). One row is one log entry. Columns:

`board, angle, climb_name, date, logged_grade, displayed_grade,
is_benchmark, tries, is_mirror, sessions_count, tries_total, is_repeat,
is_ascent, comment`

| Column | In ClimbingHub |
| --- | --- |
| `date` (`YYYY-MM-DD HH:MM:SS`) | Session day = the date part. All rows of one day form one session. |
| `angle` + `climb_name` | The climb (board location, discipline boulder, setting indoor). |
| `displayed_grade` | The climb's original grade (Kilter's grade for it at that angle). |
| `logged_grade` | The user's suggested grade; may be empty. |
| `is_ascent` | `True` = send, `False` = attempt. |
| `tries`, `tries_total`, `sessions_count` | Attempts and the ascent style (rules below). |
| `comment` | Ascent description. |
| `is_benchmark`, `is_mirror` | Always empty for the new Kilter app; ignored. |

Rules:

- **Grades** come as Font and V together, e.g. `6B+/V4`. This is not a
  slash grade between neighbouring grades: split on `/`, store the Font
  part as entered (scale Font). Kilter's pairs agree with our Font ↔ V
  table.
- **Dates** have no timezone: they are the local time of the computer that
  ran the export. The import uses the user's timezone (the browser's,
  confirmed on the import screen) and stores it with each session.
- **Style** comes from the tries, not from `is_repeat` (BoardLib marks a
  first send as a repeat when earlier attempts were logged):
  - flash: a send with `tries_total` = 1 and no earlier entry for that
    climb;
  - redpoint: the first send after more tries or earlier sessions;
  - repeat: a send of a climb that was already sent;
  - attempt: `is_ascent` = `False`.
- The attempt counts are trusted: climbers log failed tries in the Kilter
  app, so a 1-try send really is a flash.
- **Double taps:** two sends of the same climb at the same angle within
  2 minutes count as one send.
- **Re-import:** Kilter rows have no id, so an imported entry is matched
  by source + board + angle + climb name + date and time. Importing the
  same file again changes nothing.

### 6.2 How the import works (built 2026-12-14)

- Profile → Tools → "Import from Kilter Board": choose the CSV, see a
  preview (days, climbs, flashes, date range, time zone, rows left out),
  confirm. Nothing is saved before that.
- The app parses the file; the API plans the import again from the
  entries with the same shared rules, so nothing depends on trusting the
  app.
- Everything goes to one shared location, "Kilter Board" (type `board`,
  indoor). Each date becomes **one session there**, separate from other
  sessions on the same day.
- Each problem + angle is one climb (shared by everyone who imports it),
  shown as "Pebble Pusher · 40°".

### Open questions

- Board climbs count toward top 6 and badges by default for now; a filter
  or toggle can come with those features.
- Do board grades join consensus grading, or stay as the board app's grade?
  (For now Kilter's grade is the climb's original grade and the logged grade
  is the climber's vote, like any other climb.)

## Data model (first draft)

- `User`: id, name, avatar (storage keys), preferred grade systems, units,
  privacy defaults, pinned ascent ids (max 6, ordered; empty = automatic)
- `Achievement`: userId, badgeId, earnedAt (badge definitions live in code,
  in `packages/shared`, not in the database)
- `Location`: id, parentId, type (area | crag | sector | boulder | wall | gym | board),
  name, GeoJSON point, accuracy (m), visibility, sensitive flag
- `Session`: id, userId, date (local), timezone, locationId, duration,
  conditions, notes
- `Climb` (shared): id, locationId, name, discipline, setting, angle
  (board climbs only), original grade + grade system + difficulty,
  createdBy. Consensus is calculated
  from its ascents' suggested grades (may be cached on the climb).
- `Ascent` (personal): id, userId, climbId, sessionId, style, attempts,
  suggested grade + grade system + difficulty (optional, sends only),
  rating, tags, description, importKey (imported ascents only)
- `Photo`: id, ascentId, storage key, thumbnail key, width, height, EXIF GPS
  (kept private), takenAt

## Out of scope for the MVP

Friends and feed, shared crag database and topo drawings, gym QR
integrations, training plans, wearable integration.
